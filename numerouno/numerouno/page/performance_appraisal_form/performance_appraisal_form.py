# Copyright (c) 2026, NumeroUNO and contributors
# License: MIT

"""Performance Appraisal Portal (NUTC-EOMS-P22-F07.1).

Desk page with:
- paper-form layout (same as Word)
- portal dashboard (done / pending / in progress)
- access for Employee, Appraiser, Line Manager, and HR
"""

from __future__ import annotations

import json

import frappe
from frappe import _
from frappe.utils import cint, flt, getdate, today

from numerouno.numerouno.hr.appraisal_setup import (
	COMPETENCIES,
	FORM_REF,
	RATING_BANDS,
	TEMPLATE_NAME,
	get_band,
)

CYCLE_PREFIX = "NUTC Appraisal "
HR_ROLES = {
	"System Manager",
	"HR Manager",
	"HR User",
	"NUTC Appraisal User",
}


def _ensure_setup(year: int | None = None):
	from numerouno.numerouno.hr.appraisal_setup import setup

	year = int(year or getdate(today()).year)
	if not frappe.db.exists("Appraisal Template", TEMPLATE_NAME) or not frappe.db.exists(
		"Appraisal Cycle", f"{CYCLE_PREFIX}{year}"
	):
		setup(year)


def _cycle_name(year: int | None = None) -> str:
	return f"{CYCLE_PREFIX}{int(year or getdate(today()).year)}"


def _session_employee() -> str | None:
	user = frappe.session.user
	if not user or user == "Guest":
		return None
	return frappe.db.get_value("Employee", {"user_id": user, "status": "Active"}, "name")


def _is_hr() -> bool:
	if frappe.session.user == "Administrator":
		return True
	return bool(set(frappe.get_roles()) & HR_ROLES)


def _access_for_appraisal(doc) -> dict:
	"""Who the current user is relative to this appraisal."""
	emp = _session_employee()
	is_hr = _is_hr()
	is_employee = bool(emp and emp == doc.employee)
	is_appraiser = bool(emp and emp == (doc.get("custom_appraiser") or ""))
	is_line_manager = bool(emp and emp == (doc.get("custom_line_manager") or ""))

	# Fallback: Employee.reports_to as line manager when field empty on appraisal
	if emp and not is_line_manager and doc.employee:
		reports_to = frappe.db.get_value("Employee", doc.employee, "reports_to")
		if reports_to and reports_to == emp:
			is_line_manager = True

	can_view = is_hr or is_employee or is_appraiser or is_line_manager
	can_edit = is_hr or is_appraiser
	# Employee may update development notes / acknowledge; not competency scores unless HR/appraiser
	can_edit_employee_notes = can_edit or is_employee

	return {
		"is_hr": is_hr,
		"is_employee": is_employee,
		"is_appraiser": is_appraiser,
		"is_line_manager": is_line_manager,
		"can_view": can_view,
		"can_edit": can_edit,
		"can_edit_employee_notes": can_edit_employee_notes,
		"session_employee": emp,
	}


def _assert_can_view(doc):
	access = _access_for_appraisal(doc)
	if not access["can_view"]:
		frappe.throw(_("Not permitted to view this appraisal"), frappe.PermissionError)
	return access


def _assert_can_edit(doc, data=None):
	access = _access_for_appraisal(doc)
	if access["can_edit"]:
		return access
	# Employee saving only their notes
	if access["is_employee"] and data is not None:
		return access
	frappe.throw(_("Not permitted to edit this appraisal"), frappe.PermissionError)


def _competency_rows(existing=None):
	by_kra = {}
	for row in existing or []:
		kra = row.get("kra") if isinstance(row, dict) else getattr(row, "kra", None)
		if kra:
			by_kra[kra] = row

	rows = []
	for title, description, weight in COMPETENCIES:
		prev = by_kra.get(title) or {}
		if hasattr(prev, "as_dict"):
			prev = prev.as_dict()
		score = flt(prev.get("score"))
		rows.append(
			{
				"kra": title,
				"description": description,
				"per_weightage": weight,
				"score": score or "",
				"score_earned": flt(prev.get("score_earned")),
				"custom_remarks": prev.get("custom_remarks") or "",
			}
		)
	return rows


def _band_label(lower, upper) -> str:
	if lower is None:
		return f"<{upper}"
	if upper is None:
		return f"{lower}+"
	return f"{lower}-{upper}"


def _rating_bands_payload():
	return [
		{"scale": _band_label(lower, upper), "rating": rating, "description": desc}
		for lower, upper, rating, desc in RATING_BANDS
	]


def _serialize_appraisal(doc) -> dict:
	goals = []
	for row in doc.goals or []:
		goals.append(
			{
				"name": row.name,
				"kra": row.kra,
				"per_weightage": flt(row.per_weightage),
				"score": flt(row.score) if row.score is not None else "",
				"score_earned": flt(row.score_earned),
				"custom_remarks": getattr(row, "custom_remarks", None) or "",
				"description": frappe.db.get_value("KRA", row.kra, "description") or "",
			}
		)
	if not goals:
		goals = _competency_rows()

	pct = flt(doc.get("custom_score_percentage"))
	if not pct and doc.total_score:
		pct = flt(doc.total_score) * 20

	access = _access_for_appraisal(doc)
	return {
		"name": doc.name,
		"docstatus": doc.docstatus,
		"employee": doc.employee,
		"employee_name": doc.employee_name,
		"company": doc.company,
		"department": doc.department,
		"designation": doc.designation,
		"appraisal_cycle": doc.appraisal_cycle,
		"appraisal_template": doc.appraisal_template,
		"rate_goals_manually": cint(doc.rate_goals_manually),
		"total_score": flt(doc.total_score),
		"final_score": flt(doc.final_score),
		"remarks": doc.remarks or "",
		"custom_appraisal_year": doc.get("custom_appraisal_year") or "",
		"custom_division": doc.get("custom_division") or doc.department or "",
		"custom_appraiser": doc.get("custom_appraiser") or "",
		"custom_appraiser_name": doc.get("custom_appraiser_name") or "",
		"custom_line_manager": doc.get("custom_line_manager") or "",
		"custom_line_manager_name": doc.get("custom_line_manager_name") or "",
		"custom_score_percentage": pct,
		"custom_performance_band": doc.get("custom_performance_band") or get_band(pct),
		"custom_professional_development": doc.get("custom_professional_development") or "",
		"goals": goals,
		"form_ref": FORM_REF,
		"rating_bands": _rating_bands_payload(),
		"access": access,
	}


def _new_blank(employee=None, cycle=None, year=None) -> dict:
	year = int(year or getdate(today()).year)
	cycle = cycle or _cycle_name(year)
	emp = {}
	if employee and frappe.db.exists("Employee", employee):
		emp = frappe.db.get_value(
			"Employee",
			employee,
			["name", "employee_name", "department", "designation", "company", "reports_to"],
			as_dict=True,
		) or {}

	appraiser = ""
	appraiser_name = ""
	line_manager = emp.get("reports_to") or ""
	line_manager_name = ""
	if line_manager:
		line_manager_name = frappe.db.get_value("Employee", line_manager, "employee_name") or ""

	# Default appraiser = current user's employee if they are opening for someone else
	session_emp = _session_employee()
	if session_emp and session_emp != employee:
		appraiser = session_emp
		appraiser_name = frappe.db.get_value("Employee", session_emp, "employee_name") or ""

	payload = {
		"name": None,
		"docstatus": 0,
		"employee": emp.get("name") or "",
		"employee_name": emp.get("employee_name") or "",
		"company": emp.get("company") or "",
		"department": emp.get("department") or "",
		"designation": emp.get("designation") or "",
		"appraisal_cycle": cycle,
		"appraisal_template": TEMPLATE_NAME,
		"rate_goals_manually": 1,
		"total_score": 0,
		"final_score": 0,
		"remarks": "",
		"custom_appraisal_year": str(year),
		"custom_division": emp.get("department") or "",
		"custom_appraiser": appraiser,
		"custom_appraiser_name": appraiser_name,
		"custom_line_manager": line_manager,
		"custom_line_manager_name": line_manager_name,
		"custom_score_percentage": 0,
		"custom_performance_band": "",
		"custom_professional_development": "",
		"goals": _competency_rows(),
		"form_ref": FORM_REF,
		"rating_bands": _rating_bands_payload(),
	}
	# Fake a thin doc for access check
	pseudo = frappe._dict(payload)
	payload["access"] = _access_for_appraisal(pseudo)
	return payload


def _appraisal_status(docstatus, pct, has_scores) -> str:
	if cint(docstatus) == 1:
		return "Completed"
	if cint(docstatus) == 2:
		return "Cancelled"
	if has_scores or flt(pct) > 0:
		return "In Progress"
	return "Pending"


def _has_scores(appraisal_name: str) -> bool:
	return bool(
		frappe.db.sql(
			"""
			SELECT 1 FROM `tabAppraisal Goal`
			WHERE parent=%s AND IFNULL(score, 0) > 0
			LIMIT 1
			""",
			appraisal_name,
		)
	)


@frappe.whitelist()
def get_portal_context(year=None, status_filter=None, search=None):
	"""Dashboard + scoped employee list for the portal home."""
	_ensure_setup(year)
	year = int(year or getdate(today()).year)
	cycle = _cycle_name(year)
	is_hr = _is_hr()
	session_emp = _session_employee()
	status_filter = (status_filter or "All").strip()
	search = (search or "").strip().lower()

	employees = frappe.get_all(
		"Employee",
		filters={"status": "Active"},
		fields=["name", "employee_name", "department", "designation", "reports_to", "user_id", "company"],
		order_by="employee_name asc",
	)

	appraisals = frappe.get_all(
		"Appraisal",
		filters={"appraisal_cycle": cycle, "docstatus": ["<", 2]},
		fields=[
			"name",
			"employee",
			"employee_name",
			"docstatus",
			"department",
			"designation",
			"custom_appraiser",
			"custom_appraiser_name",
			"custom_line_manager",
			"custom_line_manager_name",
			"custom_score_percentage",
			"custom_performance_band",
			"modified",
		],
	)
	by_employee = {a.employee: a for a in appraisals}

	# Scope rows for non-HR
	scoped = []
	for emp in employees:
		apr = by_employee.get(emp.name)
		is_self = session_emp and emp.name == session_emp
		is_appraiser = session_emp and apr and (apr.custom_appraiser == session_emp)
		is_lm = session_emp and (
			(apr and apr.custom_line_manager == session_emp)
			or (emp.reports_to == session_emp)
		)
		if not is_hr and not (is_self or is_appraiser or is_lm):
			# Appraiser with no appraisal yet: still show direct reports? Use reports_to only for LM
			continue

		pct = flt(apr.custom_score_percentage) if apr else 0
		has_scores = _has_scores(apr.name) if apr else False
		status = _appraisal_status(apr.docstatus if apr else 0, pct, has_scores) if apr else "Not Started"
		if not apr:
			status = "Not Started"

		role_label = []
		if is_self:
			role_label.append("You")
		if is_appraiser:
			role_label.append("Appraiser")
		if is_lm and not is_self:
			role_label.append("Line Manager")
		if is_hr:
			role_label.append("HR")

		row = {
			"employee": emp.name,
			"employee_name": emp.employee_name,
			"department": emp.department,
			"designation": emp.designation,
			"appraisal": apr.name if apr else None,
			"docstatus": apr.docstatus if apr else 0,
			"status": status,
			"score_percentage": pct if apr else None,
			"performance_band": (apr.custom_performance_band if apr else "") or "",
			"appraiser": (apr.custom_appraiser_name if apr else "") or "",
			"appraiser_id": (apr.custom_appraiser if apr else "") or "",
			"line_manager": (apr.custom_line_manager_name if apr else "")
			or (frappe.db.get_value("Employee", emp.reports_to, "employee_name") if emp.reports_to else ""),
			"line_manager_id": (apr.custom_line_manager if apr else "") or (emp.reports_to or ""),
			"my_roles": role_label,
			"can_open": True,
			"can_create": is_hr or is_lm or (session_emp and not is_self),
		}

		if search:
			hay = " ".join(
				[
					row["employee_name"] or "",
					row["employee"] or "",
					row["department"] or "",
					row["designation"] or "",
					row["appraiser"] or "",
					row["status"] or "",
				]
			).lower()
			if search not in hay:
				continue

		if status_filter and status_filter != "All":
			if status_filter == "Pending":
				if row["status"] not in ("Pending", "Not Started"):
					continue
			elif row["status"] != status_filter:
				continue

		scoped.append(row)

	# Company-wide stats (HR) or scoped stats
	stat_source = scoped
	if is_hr:
		# Full company stats regardless of current filter — rebuild unfiltered
		stat_source = []
		for emp in employees:
			apr = by_employee.get(emp.name)
			pct = flt(apr.custom_score_percentage) if apr else 0
			has_scores = _has_scores(apr.name) if apr else False
			status = (
				_appraisal_status(apr.docstatus if apr else 0, pct, has_scores) if apr else "Not Started"
			)
			stat_source.append({"status": status, "score_percentage": pct if apr else None})

	counts = {
		"total_employees": len(stat_source) if is_hr else len(scoped),
		"completed": 0,
		"in_progress": 0,
		"pending": 0,
		"not_started": 0,
		"cancelled": 0,
	}
	# For HR use all employees; for others use scoped list before status filter
	if is_hr:
		base_rows = []
		for emp in employees:
			apr = by_employee.get(emp.name)
			pct = flt(apr.custom_score_percentage) if apr else 0
			has_scores = _has_scores(apr.name) if apr else False
			status = (
				_appraisal_status(apr.docstatus, pct, has_scores) if apr else "Not Started"
			)
			base_rows.append(status)
		counts["total_employees"] = len(employees)
		for st in base_rows:
			key = {
				"Completed": "completed",
				"In Progress": "in_progress",
				"Pending": "pending",
				"Not Started": "not_started",
				"Cancelled": "cancelled",
			}.get(st)
			if key:
				counts[key] += 1
	else:
		# Recompute scoped without status/search filter for accurate cards
		all_scoped_status = []
		for emp in employees:
			apr = by_employee.get(emp.name)
			is_self = session_emp and emp.name == session_emp
			is_appraiser = session_emp and apr and (apr.custom_appraiser == session_emp)
			is_lm = session_emp and (
				(apr and apr.custom_line_manager == session_emp) or (emp.reports_to == session_emp)
			)
			if not (is_self or is_appraiser or is_lm):
				continue
			pct = flt(apr.custom_score_percentage) if apr else 0
			has_scores = _has_scores(apr.name) if apr else False
			status = (
				_appraisal_status(apr.docstatus, pct, has_scores) if apr else "Not Started"
			)
			all_scoped_status.append(status)
		counts["total_employees"] = len(all_scoped_status)
		for st in all_scoped_status:
			key = {
				"Completed": "completed",
				"In Progress": "in_progress",
				"Pending": "pending",
				"Not Started": "not_started",
				"Cancelled": "cancelled",
			}.get(st)
			if key:
				counts[key] += 1

	done = counts["completed"]
	remaining = counts["total_employees"] - done
	pct_done = round((done / counts["total_employees"]) * 100, 1) if counts["total_employees"] else 0

	my_appraisal = None
	if session_emp:
		for row in scoped:
			if row["employee"] == session_emp:
				my_appraisal = row
				break
		if not my_appraisal:
			apr = by_employee.get(session_emp)
			emp = next((e for e in employees if e.name == session_emp), None)
			if emp:
				pct = flt(apr.custom_score_percentage) if apr else 0
				has_scores = _has_scores(apr.name) if apr else False
				my_appraisal = {
					"employee": emp.name,
					"employee_name": emp.employee_name,
					"appraisal": apr.name if apr else None,
					"status": (
						_appraisal_status(apr.docstatus, pct, has_scores) if apr else "Not Started"
					),
					"score_percentage": pct if apr else None,
					"performance_band": (apr.custom_performance_band if apr else "") or "",
				}

	return {
		"year": year,
		"cycle": cycle,
		"form_ref": FORM_REF,
		"is_hr": is_hr,
		"session_employee": session_emp,
		"session_employee_name": frappe.db.get_value("Employee", session_emp, "employee_name")
		if session_emp
		else None,
		"counts": counts,
		"pct_done": pct_done,
		"remaining": remaining,
		"my_appraisal": my_appraisal,
		"rows": scoped,
		"status_filter": status_filter,
		"search": search,
	}


@frappe.whitelist()
def get_form_data(docname=None, employee=None, appraisal_cycle=None, year=None):
	_ensure_setup(year)
	year = int(year or getdate(today()).year)
	cycle = appraisal_cycle or _cycle_name(year)

	if docname:
		if not frappe.db.exists("Appraisal", docname):
			frappe.throw(_("Appraisal {0} not found").format(docname))
		doc = frappe.get_doc("Appraisal", docname)
		_assert_can_view(doc)
		return _serialize_appraisal(doc)

	if employee:
		existing = frappe.db.get_value(
			"Appraisal",
			{"employee": employee, "appraisal_cycle": cycle, "docstatus": ["<", 2]},
			"name",
		)
		if existing:
			doc = frappe.get_doc("Appraisal", existing)
			_assert_can_view(doc)
			return _serialize_appraisal(doc)

		# New blank — allow HR, line manager (reports_to), or self
		session_emp = _session_employee()
		reports_to = frappe.db.get_value("Employee", employee, "reports_to")
		if not (
			_is_hr()
			or session_emp == employee
			or (session_emp and session_emp == reports_to)
		):
			frappe.throw(_("Not permitted to create appraisal for this employee"), frappe.PermissionError)
		payload = _new_blank(employee=employee, cycle=cycle, year=year)
		if not payload["access"]["can_view"] and not _is_hr():
			# Self creating own blank is OK
			if session_emp != employee:
				frappe.throw(_("Not permitted"), frappe.PermissionError)
		return payload

	return _new_blank(cycle=cycle, year=year)


@frappe.whitelist()
def save_form(data):
	_ensure_setup()
	if isinstance(data, str):
		data = json.loads(data)

	employee = data.get("employee")
	if not employee:
		frappe.throw(_("Employee is required"))

	cycle = data.get("appraisal_cycle") or _cycle_name()
	if not frappe.db.exists("Appraisal Cycle", cycle):
		_ensure_setup()

	docname = data.get("name")
	if docname and frappe.db.exists("Appraisal", docname):
		doc = frappe.get_doc("Appraisal", docname)
		if doc.docstatus == 1:
			frappe.throw(_("Submitted appraisals cannot be edited. Amend first."))
		access = _assert_can_edit(doc, data)
	else:
		existing = frappe.db.get_value(
			"Appraisal",
			{"employee": employee, "appraisal_cycle": cycle, "docstatus": ["<", 2]},
			"name",
		)
		if existing:
			doc = frappe.get_doc("Appraisal", existing)
			if doc.docstatus == 1:
				frappe.throw(_("A submitted appraisal already exists for this employee/cycle."))
			access = _assert_can_edit(doc, data)
		else:
			session_emp = _session_employee()
			reports_to = frappe.db.get_value("Employee", employee, "reports_to")
			if not (
				_is_hr()
				or session_emp == employee
				or (session_emp and session_emp == reports_to)
			):
				frappe.throw(_("Not permitted to create this appraisal"), frappe.PermissionError)
			doc = frappe.new_doc("Appraisal")
			doc.employee = employee
			doc.appraisal_cycle = cycle
			access = _access_for_appraisal(
				frappe._dict(
					{
						"employee": employee,
						"custom_appraiser": data.get("custom_appraiser"),
						"custom_line_manager": data.get("custom_line_manager") or reports_to,
					}
				)
			)

	# Resolve appraiser / LM names from IDs
	for id_field, name_field in (
		("custom_appraiser", "custom_appraiser_name"),
		("custom_line_manager", "custom_line_manager_name"),
	):
		emp_id = data.get(id_field) or ""
		if emp_id and frappe.db.exists("Employee", emp_id):
			data[name_field] = frappe.db.get_value("Employee", emp_id, "employee_name") or data.get(
				name_field
			)

	doc.appraisal_template = TEMPLATE_NAME
	doc.rate_goals_manually = 1

	if access.get("can_edit") or _is_hr():
		doc.remarks = data.get("remarks") or ""
		for field in (
			"custom_appraisal_year",
			"custom_division",
			"custom_appraiser",
			"custom_appraiser_name",
			"custom_line_manager",
			"custom_line_manager_name",
			"custom_professional_development",
		):
			if frappe.get_meta("Appraisal").has_field(field):
				doc.set(field, data.get(field) or "")

		doc.set("goals", [])
		total = 0.0
		total_weight = 0.0
		for row in data.get("goals") or _competency_rows():
			score = flt(row.get("score"))
			weight = flt(row.get("per_weightage"))
			earned = flt(score) * weight / 100.0
			total += earned
			total_weight += weight
			doc.append(
				"goals",
				{
					"kra": row.get("kra"),
					"per_weightage": weight,
					"score": score,
					"score_earned": earned,
					"custom_remarks": row.get("custom_remarks") or "",
				},
			)

		if total_weight and abs(total_weight - 100.0) > 0.05:
			frappe.throw(_("Total weightage must be 100%. Currently {0}%").format(total_weight))

		doc.total_score = flt(total, 3)
		doc.final_score = doc.total_score
		pct = flt(doc.total_score) * 20.0
		if frappe.get_meta("Appraisal").has_field("custom_score_percentage"):
			doc.custom_score_percentage = flt(pct, 2)
		if frappe.get_meta("Appraisal").has_field("custom_performance_band"):
			doc.custom_performance_band = get_band(pct)
	else:
		# Employee-only: development notes
		if frappe.get_meta("Appraisal").has_field("custom_professional_development"):
			doc.custom_professional_development = data.get("custom_professional_development") or ""

	doc.save(ignore_permissions=True)
	frappe.db.commit()
	return _serialize_appraisal(frappe.get_doc("Appraisal", doc.name))


@frappe.whitelist()
def submit_form(docname):
	doc = frappe.get_doc("Appraisal", docname)
	access = _assert_can_edit(doc)
	if not (access["can_edit"] or _is_hr()):
		frappe.throw(_("Only the appraiser or HR can submit"), frappe.PermissionError)
	doc.submit()
	frappe.db.commit()
	return _serialize_appraisal(doc)


@frappe.whitelist()
def cancel_form(docname):
	doc = frappe.get_doc("Appraisal", docname)
	if not _is_hr():
		frappe.throw(_("Only HR can cancel"), frappe.PermissionError)
	doc.cancel()
	frappe.db.commit()
	return _serialize_appraisal(doc)


@frappe.whitelist()
def amend_form(docname):
	doc = frappe.get_doc("Appraisal", docname)
	if not _is_hr():
		frappe.throw(_("Only HR can amend"), frappe.PermissionError)
	amended = frappe.copy_doc(doc)
	amended.amended_from = doc.name
	amended.insert(ignore_permissions=True)
	frappe.db.commit()
	return _serialize_appraisal(amended)


@frappe.whitelist()
def search_employees(txt=None):
	if not (_is_hr() or _session_employee()):
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	txt = (txt or "").strip()
	filters = {"status": "Active"}
	or_filters = None
	if txt:
		or_filters = [
			["employee_name", "like", f"%{txt}%"],
			["name", "like", f"%{txt}%"],
		]
	return frappe.get_list(
		"Employee",
		filters=filters,
		or_filters=or_filters,
		fields=["name", "employee_name", "department", "designation"],
		limit_page_length=20,
		order_by="employee_name asc",
	)
