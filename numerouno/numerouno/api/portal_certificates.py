"""Customer booking portal → certificate list / download (Assessment Result).

Called server-to-server from the NUTC Desk portal with X-Avynqo-Secret
(same shared secret as training schedule booking APIs).
"""

from __future__ import annotations

import base64
import hmac
import io
import json
import os
import zipfile

import frappe
from frappe import _
from frappe.utils import add_days, cint, get_datetime, getdate


def _portal_secret_ok() -> bool:
	"""Logged-in ERP users, or Guest with the desk booking secret."""
	if frappe.session.user and frappe.session.user != "Guest":
		return True
	expected = frappe.conf.get("avynqo_booking_secret") or ""
	given = frappe.get_request_header("X-Avynqo-Secret") or ""
	return bool(expected) and hmac.compare_digest(str(given), str(expected))


def _require_portal_secret():
	if not _portal_secret_ok():
		frappe.throw(_("Not allowed."), frappe.PermissionError)


def _normalize_customer_text(value):
	if not value:
		return None
	return " ".join(str(value).split())


def _customer_aliases(customer: str) -> list[str]:
	"""ERP Customer name/id → all strings that appear on Assessment Result.customer_name."""
	customer = (customer or "").strip()
	if not customer:
		return []

	names: list[str] = []

	def add(raw):
		raw = (raw or "").strip()
		norm = _normalize_customer_text(raw)
		for v in (raw, norm):
			if v and v not in names:
				names.append(v)

	add(customer)

	if frappe.db.exists("Customer", customer):
		row = frappe.db.get_value(
			"Customer", customer, ["name", "customer_name"], as_dict=True
		) or {}
		add(row.get("name"))
		add(row.get("customer_name"))
	else:
		# Match by display name
		for row in frappe.get_all(
			"Customer",
			filters={"customer_name": customer},
			fields=["name", "customer_name"],
			limit_page_length=5,
		):
			add(row.get("name"))
			add(row.get("customer_name"))

		# Fuzzy: normalized equality against a few candidates
		norm = _normalize_customer_text(customer)
		if norm:
			for row in frappe.db.sql(
				"""
				select name, customer_name from `tabCustomer`
				where customer_name like %(q)s
				limit 20
				""",
				{"q": f"%{norm[:40]}%"},
				as_dict=True,
			):
				if _normalize_customer_text(row.get("customer_name")) == norm:
					add(row.get("name"))
					add(row.get("customer_name"))

	return names


def _assert_cert_for_customer(doc, aliases: list[str]):
	from numerouno.numerouno.utils.trainer_confirmation import assert_ready_for_client_portal

	if not cint(doc.get("custom_show_on_portal")):
		frappe.throw(_("Certificate {0} is not available for download.").format(doc.name))
	assert_ready_for_client_portal(doc)

	cust = (doc.get("customer_name") or "").strip()
	if not cust and doc.get("student"):
		cust = (frappe.db.get_value("Student", doc.student, "customer_name") or "").strip()
	if aliases and cust not in aliases and _normalize_customer_text(cust) not in {
		_normalize_customer_text(a) for a in aliases
	}:
		frappe.throw(_("Certificate {0} does not belong to this customer.").format(doc.name))


def _get_uploaded_certificate_pdf(doc):
	custom_certificate = doc.get("custom_certificate")
	if not custom_certificate or not str(custom_certificate).lower().endswith(".pdf"):
		return None, None

	if custom_certificate.startswith("/private/files/"):
		file_path = frappe.get_site_path(
			"private", "files", os.path.basename(custom_certificate)
		)
	elif custom_certificate.startswith("/files/"):
		file_path = frappe.get_site_path(
			"public", "files", os.path.basename(custom_certificate)
		)
	else:
		return None, None

	if not os.path.exists(file_path):
		return None, None

	with open(file_path, "rb") as pdf_file:
		return os.path.basename(file_path), pdf_file.read()


def _expiry_info(creation):
	from frappe.utils import nowdate

	current = getdate(nowdate())
	created = getdate(creation) if creation else current
	expiry = add_days(created, 365)
	days = (expiry - current).days
	is_expired = current > expiry
	return {
		"expiry_date": str(expiry),
		"days_until_expiry": days,
		"is_expired": is_expired,
		"needs_renewal": is_expired or days <= 30,
	}


@frappe.whitelist(allow_guest=True)
def resolve_portal_customer(company=None, customer=None):
	"""Resolve a company / customer string to an ERP Customer name (for Desk linking)."""
	_require_portal_secret()
	q = (customer or company or "").strip()
	if not q:
		return {"matched": False, "customers": []}

	aliases = _customer_aliases(q)
	exact = None
	if frappe.db.exists("Customer", q):
		exact = frappe.db.get_value(
			"Customer", q, ["name", "customer_name"], as_dict=True
		)
	elif aliases:
		# Prefer Customer doctype name when present
		for a in aliases:
			if frappe.db.exists("Customer", a):
				exact = frappe.db.get_value(
					"Customer", a, ["name", "customer_name"], as_dict=True
				)
				break

	# Search suggestions
	like = f"%{q}%"
	suggestions = frappe.db.sql(
		"""
		select name, customer_name
		from `tabCustomer`
		where name like %(q)s or customer_name like %(q)s
		order by customer_name asc
		limit 15
		""",
		{"q": like},
		as_dict=True,
	)

	return {
		"matched": bool(exact),
		"customer": exact,
		"aliases": aliases,
		"customers": suggestions,
	}


@frappe.whitelist(allow_guest=True)
def list_portal_certificates(customer=None, filters=None, start=0, page_length=25):
	"""List portal-ready certificates for one ERP Customer."""
	_require_portal_secret()

	from numerouno.numerouno.utils.trainer_confirmation import (
		get_trainer_confirmation_policy_start,
		is_portal_trainer_confirmation_enabled,
		portal_confirmation_sql,
	)

	customer = (customer or "").strip()
	if not customer:
		frappe.throw(_("Customer is required."))

	aliases = _customer_aliases(customer)
	if not aliases:
		return {
			"customer": customer,
			"aliases": [],
			"certificates": [],
			"count": 0,
			"linked": False,
			"message": "No ERP Customer matched this company. Link the ERP Customer on the Desk.",
		}

	if isinstance(filters, str):
		filters = json.loads(filters) if filters else {}
	filters = filters or {}
	start = max(0, cint(start))
	page_length = min(100, max(1, cint(page_length) or 25))

	conditions = [
		"`tabAssessment Result`.docstatus = 1",
		"`tabAssessment Result`.custom_show_on_portal = 1",
		"`tabAssessment Result`.customer_name in %(customer_names)s",
	]
	values = {"customer_names": tuple(aliases)}

	if is_portal_trainer_confirmation_enabled():
		conditions.append(portal_confirmation_sql("tabAssessment Result"))
		values["trainer_confirm_cutoff"] = get_trainer_confirmation_policy_start()

	if filters.get("date"):
		start_dt = get_datetime(filters["date"])
		end_dt = add_days(start_dt, 1)
		conditions.append(
			"`tabAssessment Result`.creation between %(creation_start)s and %(creation_end)s"
		)
		values["creation_start"] = start_dt
		values["creation_end"] = end_dt
	if filters.get("student"):
		student_search = str(filters["student"]).strip()
		if student_search:
			conditions.append(
				"(`tabAssessment Result`.student_name like %(student_search)s"
				" or `tabAssessment Result`.student like %(student_search)s)"
			)
			values["student_search"] = f"%{student_search}%"
	if filters.get("program"):
		conditions.append("`tabAssessment Result`.program like %(program)s")
		values["program"] = f"%{filters['program']}%"
	if filters.get("student_group"):
		conditions.append("`tabAssessment Result`.student_group like %(student_group)s")
		values["student_group"] = f"%{filters['student_group']}%"
	if filters.get("name"):
		conditions.append("`tabAssessment Result`.name like %(cert_name)s")
		values["cert_name"] = f"%{filters['name']}%"

	values["limit_start"] = start
	values["page_length"] = page_length

	rows = frappe.db.sql(
		f"""
		select
			name, program, grade, student, student_name, customer_name,
			student_group, creation, course_start_date, date
		from `tabAssessment Result`
		where {" and ".join(conditions)}
		order by modified desc
		limit %(page_length)s offset %(limit_start)s
		""",
		values,
		as_dict=True,
	)

	expiry_filter = (
		getdate(filters.get("expiry_date")) if filters.get("expiry_date") else None
	)
	out = []
	for cert in rows:
		info = _expiry_info(cert.get("creation"))
		cert.update(info)
		if expiry_filter and getdate(cert.get("expiry_date")) != expiry_filter:
			continue
		out.append(
			{
				"name": cert.get("name"),
				"program": cert.get("program"),
				"grade": cert.get("grade"),
				"student": cert.get("student"),
				"student_name": cert.get("student_name"),
				"customer_name": cert.get("customer_name"),
				"student_group": cert.get("student_group"),
				"creation": str(cert.get("creation") or ""),
				"course_start_date": str(cert.get("course_start_date") or cert.get("date") or ""),
				"expiry_date": cert.get("expiry_date"),
				"days_until_expiry": cert.get("days_until_expiry"),
				"is_expired": cert.get("is_expired"),
				"needs_renewal": cert.get("needs_renewal"),
			}
		)

	return {
		"customer": customer,
		"aliases": aliases,
		"certificates": out,
		"count": len(out),
		"linked": True,
		"start": start,
		"page_length": page_length,
	}


@frappe.whitelist(allow_guest=True)
def download_portal_certificates(
	customer=None,
	names=None,
	format_name="Assessment Result",
	letterhead="Letter Head New",
	no_letterhead=0,
):
	"""Return selected certificate PDFs as a base64 zip (for Desk to stream)."""
	_require_portal_secret()
	from frappe.utils.print_utils import get_print

	customer = (customer or "").strip()
	if not customer:
		frappe.throw(_("Customer is required."))
	aliases = _customer_aliases(customer)
	if not aliases:
		frappe.throw(_("No ERP Customer matched this company."))

	if isinstance(names, str):
		names = json.loads(names) if names else []
	names = [str(n).strip() for n in (names or []) if str(n).strip()]
	if not names:
		frappe.throw(_("No certificates selected."))
	if len(names) > 50:
		frappe.throw(_("Too many certificates selected (max 50)."))

	def _pdf_for(name):
		doc = frappe.get_doc("Assessment Result", name)
		_assert_cert_for_customer(doc, aliases)
		filename, pdf_content = _get_uploaded_certificate_pdf(doc)
		if not pdf_content:
			# Print permission is checked against the session user (Guest for portal calls);
			# the secret and customer ownership were verified above.
			previous_user = frappe.session.user
			frappe.set_user("Administrator")
			try:
				pdf_content = get_print(
					doctype="Assessment Result",
					name=name,
					print_format=format_name,
					as_pdf=True,
					letterhead=letterhead,
					no_letterhead=cint(no_letterhead),
				)
			finally:
				frappe.set_user(previous_user)
			filename = f"{name}.pdf"
		return filename.replace("/", "_"), pdf_content

	if len(names) == 1:
		filename, content = _pdf_for(names[0])
		content_type = "application/pdf"
	else:
		zip_buffer = io.BytesIO()
		with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
			for name in names:
				fname, pdf_content = _pdf_for(name)
				zip_file.writestr(fname, pdf_content)
		content = zip_buffer.getvalue()
		filename = "certificates.zip"
		content_type = "application/zip"

	return {
		"filename": filename,
		"content_type": content_type,
		"content": base64.b64encode(content).decode("ascii"),
		"size": len(content),
		"count": len(names),
	}
