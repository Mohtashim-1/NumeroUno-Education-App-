# Copyright (c) 2026, NumeroUNO and contributors
# License: MIT

"""Performance Appraisal Portal (2026: NUTC-P22-F07.1 / F07.2 / F07.3).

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
	CAT_ADMIN,
	CATEGORY_CONFIG,
	CATEGORY_OPTIONS,
	GM_DESIGNATION,
	GROUP_ORDER,
	RATING_BANDS,
	all_category_configs,
	category_for_designation,
	get_band,
	get_category_config,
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
	templates_ready = all(
		frappe.db.exists("Appraisal Template", cfg["template"]) for cfg in CATEGORY_CONFIG.values()
	)
	fields_ready = frappe.get_meta("Appraisal").has_field("custom_gm_signature")
	if not (templates_ready and fields_ready) or not frappe.db.exists(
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


def _is_gm() -> bool:
	"""General Manager (by designation) or an administrator."""
	if frappe.session.user == "Administrator" or "System Manager" in frappe.get_roles():
		return True
	emp = _session_employee()
	return bool(emp and frappe.db.get_value("Employee", emp, "designation") == GM_DESIGNATION)


def _manager_of(employee: str | None) -> str | None:
	if not employee:
		return None
	return frappe.db.get_value("Employee", employee, "reports_to") or None


def _access_for_appraisal(doc) -> dict:
	"""Who the current user is relative to this appraisal.

	Rule (Minhaj): the employee's manager (reports_to) is their Appraiser.
	"""
	emp = _session_employee()
	is_hr = _is_hr()
	is_employee = bool(emp and emp == doc.employee)

	reports_to = _manager_of(doc.employee) if doc.employee else None
	appraiser_id = doc.get("custom_appraiser") or reports_to or ""
	line_manager_id = doc.get("custom_line_manager") or reports_to or ""

	is_appraiser = bool(emp and emp == appraiser_id)
	is_line_manager = bool(emp and emp == line_manager_id)
	# Manager of the employee is always treated as appraiser even before the field is filled
	if emp and reports_to and emp == reports_to:
		is_appraiser = True
		is_line_manager = True

	is_gm = _is_gm()
	can_view = is_hr or is_gm or is_employee or is_appraiser or is_line_manager
	can_edit = is_hr or is_appraiser
	can_edit_employee_notes = can_edit or is_employee
	can_sign_employee = is_hr or is_employee
	can_sign_appraiser = is_hr or is_appraiser
	can_sign_line_manager = is_hr or is_line_manager

	return {
		"is_hr": is_hr,
		"is_gm": is_gm,
		"can_edit_gm": is_gm,
		"can_sign_gm": is_gm,
		"is_employee": is_employee,
		"is_appraiser": is_appraiser,
		"is_line_manager": is_line_manager,
		"can_view": can_view,
		"can_edit": can_edit,
		"can_edit_employee_notes": can_edit_employee_notes,
		"can_sign_employee": can_sign_employee,
		"can_sign_appraiser": can_sign_appraiser,
		"can_sign_line_manager": can_sign_line_manager,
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
	if (access["is_employee"] or access["is_gm"]) and data is not None:
		return access
	frappe.throw(_("Not permitted to edit this appraisal"), frappe.PermissionError)


def _competency_rows(category=None, existing=None):
	"""Rows of the category form, keeping scores/remarks already given."""
	by_kra = {}
	for row in existing or []:
		kra = row.get("kra") if isinstance(row, dict) else getattr(row, "kra", None)
		if kra:
			by_kra[kra] = row

	rows = []
	for comp in get_category_config(category)["competencies"]:
		prev = by_kra.get(comp["kra"]) or {}
		if hasattr(prev, "as_dict"):
			prev = prev.as_dict()
		score = flt(prev.get("score"))
		rows.append(
			{
				"kra": comp["kra"],
				"group": comp["group"],
				"description": comp["description"],
				"per_weightage": comp["per_weightage"],
				"score": score or "",
				"score_earned": flt(prev.get("score_earned")),
				"custom_remarks": prev.get("custom_remarks") or "",
			}
		)
	return rows


def _category_of(doc_or_dict) -> str:
	cat = doc_or_dict.get("custom_appraisal_category")
	if cat in CATEGORY_CONFIG:
		return cat
	return category_for_designation(doc_or_dict.get("designation"))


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


EXTRA_TEXT_FIELDS = (
	"custom_pdp_required",
	"custom_appraisee_comments",
	"custom_appraiser_comments",
	"custom_gm_overall_assessment",
	"custom_gm_values_alignment",
	"custom_gm_salary_review",
	"custom_gm_bonus",
	"custom_gm_promotion",
	"custom_gm_pdp_approved",
	"custom_gm_notes",
	"custom_gm_name",
	"custom_gm_signature",
)

EMPLOYEE_NOTE_FIELDS = ("custom_appraisee_comments",)
APPRAISER_FIELDS = (
	"custom_pdp_required",
	"custom_appraiser_comments",
)
GM_FIELDS = (
	"custom_gm_overall_assessment",
	"custom_gm_values_alignment",
	"custom_gm_salary_review",
	"custom_gm_bonus",
	"custom_gm_promotion",
	"custom_gm_pdp_approved",
	"custom_gm_notes",
	"custom_gm_name",
)


def _extra_fields(doc) -> dict:
	out = {f: doc.get(f) or "" for f in EXTRA_TEXT_FIELDS}
	out["custom_gm_signed_on"] = str(doc.get("custom_gm_signed_on") or "")
	return out


def _serialize_appraisal(doc) -> dict:
	category = _category_of(doc)
	cfg = get_category_config(category)
	config_kras = {c["kra"] for c in cfg["competencies"]}
	doc_kras = {g.kra for g in doc.goals or []}
	if doc.docstatus == 1 and doc_kras and doc_kras != config_kras:
		# legacy submitted appraisal: show exactly what was submitted
		group_of = {c["kra"]: c["group"] for c in cfg["competencies"]}
		goals = [
			{
				"name": row.name,
				"kra": row.kra,
				"group": group_of.get(row.kra, GROUP_ORDER[-1]),
				"per_weightage": flt(row.per_weightage),
				"score": flt(row.score) if row.score is not None else "",
				"score_earned": flt(row.score_earned),
				"custom_remarks": getattr(row, "custom_remarks", None) or "",
				"description": frappe.db.get_value("KRA", row.kra, "description") or "",
			}
			for row in doc.goals
		]
	else:
		goals = _competency_rows(category, doc.goals)

	pct = flt(doc.get("custom_score_percentage"))
	if not pct and doc.total_score:
		pct = flt(doc.total_score) * 20

	access = _access_for_appraisal(doc)
	reports_to = _manager_of(doc.employee)
	appraiser = doc.get("custom_appraiser") or reports_to or ""
	line_manager = doc.get("custom_line_manager") or reports_to or ""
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
		"category": category,
		"categories": all_category_configs(),
		"group_order": GROUP_ORDER,
		"rate_goals_manually": cint(doc.rate_goals_manually),
		"total_score": flt(doc.total_score),
		"final_score": flt(doc.final_score),
		"remarks": doc.remarks or "",
		"custom_appraisal_year": doc.get("custom_appraisal_year")
		or (doc.appraisal_cycle or "")[-4:]
		or "",
		"custom_division": doc.get("custom_division") or doc.department or "",
		"custom_appraiser": appraiser,
		"custom_appraiser_name": doc.get("custom_appraiser_name")
		or (frappe.db.get_value("Employee", appraiser, "employee_name") if appraiser else "")
		or "",
		"custom_line_manager": line_manager,
		"custom_line_manager_name": doc.get("custom_line_manager_name")
		or (frappe.db.get_value("Employee", line_manager, "employee_name") if line_manager else "")
		or "",
		"custom_score_percentage": pct,
		"custom_performance_band": doc.get("custom_performance_band") or get_band(pct),
		"custom_professional_development": doc.get("custom_professional_development") or "",
		"custom_employee_signature": doc.get("custom_employee_signature") or "",
		"custom_employee_signed_on": str(doc.get("custom_employee_signed_on") or ""),
		"custom_appraiser_signature": doc.get("custom_appraiser_signature") or "",
		"custom_appraiser_signed_on": str(doc.get("custom_appraiser_signed_on") or ""),
		"custom_line_manager_signature": doc.get("custom_line_manager_signature") or "",
		"custom_line_manager_signed_on": str(doc.get("custom_line_manager_signed_on") or ""),
		**_extra_fields(doc),
		"goals": goals,
		"form_ref": cfg["form_ref"],
		"form_title": cfg["title"],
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

	category = category_for_designation(emp.get("designation"))
	cfg = get_category_config(category)

	# Managers (reports_to) are the Appraiser for their team
	manager = emp.get("reports_to") or ""
	manager_name = (
		frappe.db.get_value("Employee", manager, "employee_name") if manager else ""
	) or ""

	payload = {
		"name": None,
		"docstatus": 0,
		"employee": emp.get("name") or "",
		"employee_name": emp.get("employee_name") or "",
		"company": emp.get("company") or "",
		"department": emp.get("department") or "",
		"designation": emp.get("designation") or "",
		"appraisal_cycle": cycle,
		"appraisal_template": get_category_config(category)["template"],
		"category": category,
		"categories": all_category_configs(),
		"group_order": GROUP_ORDER,
		"rate_goals_manually": 1,
		"total_score": 0,
		"final_score": 0,
		"remarks": "",
		"custom_appraisal_year": str(year),
		"custom_division": emp.get("department") or "",
		"custom_appraiser": manager,
		"custom_appraiser_name": manager_name,
		"custom_line_manager": manager,
		"custom_line_manager_name": manager_name,
		"custom_score_percentage": 0,
		"custom_performance_band": "",
		"custom_professional_development": "",
		"custom_employee_signature": "",
		"custom_employee_signed_on": "",
		"custom_appraiser_signature": "",
		"custom_appraiser_signed_on": "",
		"custom_line_manager_signature": "",
		"custom_line_manager_signed_on": "",
		**{f: "" for f in EXTRA_TEXT_FIELDS},
		"custom_gm_signed_on": "",
		"goals": _competency_rows(category),
		"form_ref": cfg["form_ref"],
		"form_title": cfg["title"],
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


def scoped_all_for_pdp(employees, by_employee, sees_all, session_emp, pdp_by_employee):
	"""PDP status bucket for each employee visible to the user (for the dashboard cards)."""
	buckets = []
	for emp in employees:
		apr = by_employee.get(emp.name)
		is_self = session_emp and emp.name == session_emp
		is_manager = session_emp and emp.reports_to == session_emp
		is_apr = session_emp and apr and (
			apr.custom_appraiser == session_emp or apr.custom_line_manager == session_emp
		)
		if not (sees_all or is_self or is_manager or is_apr):
			continue
		status = (pdp_by_employee.get(emp.name) or {}).get("status")
		buckets.append(
			{"Completed": "completed", "In Progress": "in_progress", "Draft": "draft"}.get(
				status, "not_started"
			)
		)
	return buckets


@frappe.whitelist()
def get_portal_context(year=None, status_filter=None, search=None):
	"""Dashboard + scoped employee list for the portal home."""
	_ensure_setup(year)
	year = int(year or getdate(today()).year)
	cycle = _cycle_name(year)
	from numerouno.numerouno.hr.appraisal_setup import assign_managers_as_appraisers

	assign_managers_as_appraisers(cycle)
	is_hr = _is_hr()
	sees_all = is_hr or _is_gm()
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
			"custom_appraisal_category",
			"custom_employee_signature",
			"modified",
		],
	)
	by_employee = {a.employee: a for a in appraisals}
	gm_signed = set(
		frappe.db.sql_list(
			"""SELECT name FROM `tabAppraisal`
			WHERE appraisal_cycle=%s AND docstatus<2 AND IFNULL(custom_gm_signature, '') != ''""",
			cycle,
		)
	)
	pdp_by_employee = {
		p.employee: p
		for p in frappe.get_all(
			"Personal Development Plan",
			filters={"appraisal_year": str(year)},
			fields=["name", "employee", "status"],
		)
	}

	# Scope rows for non-HR
	scoped = []
	for emp in employees:
		apr = by_employee.get(emp.name)
		is_self = session_emp and emp.name == session_emp
		# Managers (reports_to) are appraisers for their team
		is_manager = session_emp and emp.reports_to == session_emp
		is_appraiser = is_manager or (
			session_emp and apr and (apr.custom_appraiser == session_emp)
		)
		is_lm = is_manager or (
			session_emp and apr and (apr.custom_line_manager == session_emp)
		)
		if not sees_all and not (is_self or is_appraiser or is_lm):
			continue

		pct = flt(apr.custom_score_percentage) if apr else 0
		has_scores = _has_scores(apr.name) if apr else False
		status = _appraisal_status(apr.docstatus if apr else 0, pct, has_scores) if apr else "Not Started"
		if not apr:
			status = "Not Started"

		role_label = []
		if is_self:
			role_label.append("You")
		if is_appraiser and not is_self:
			role_label.append("Appraiser")
		if is_lm and not is_self:
			role_label.append("Line Manager")
		if is_hr:
			role_label.append("HR")

		manager_name = (
			frappe.db.get_value("Employee", emp.reports_to, "employee_name") if emp.reports_to else ""
		) or ""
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
			"appraiser": (apr.custom_appraiser_name if apr else "") or manager_name,
			"appraiser_id": (apr.custom_appraiser if apr else "") or (emp.reports_to or ""),
			"line_manager": (apr.custom_line_manager_name if apr else "") or manager_name,
			"line_manager_id": (apr.custom_line_manager if apr else "") or (emp.reports_to or ""),
			"my_roles": role_label,
			"can_open": True,
			"can_create": is_hr or is_manager or is_appraiser,
			"employee_signed": bool(apr and apr.custom_employee_signature),
			"gm_signed": bool(apr and apr.name in gm_signed),
			"category": (apr.custom_appraisal_category if apr else "")
			or category_for_designation(emp.designation),
			"pdp": (pdp_by_employee.get(emp.name) or {}).get("name"),
			"pdp_status": (pdp_by_employee.get(emp.name) or {}).get("status") or "Not Started",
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
	if sees_all:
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
		"total_employees": len(stat_source) if sees_all else len(scoped),
		"completed": 0,
		"in_progress": 0,
		"pending": 0,
		"not_started": 0,
		"cancelled": 0,
	}
	# For HR/GM use all employees; for others use scoped list before status filter
	if sees_all:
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
			is_manager = session_emp and emp.reports_to == session_emp
			is_appraiser = is_manager or (
				session_emp and apr and (apr.custom_appraiser == session_emp)
			)
			is_lm = is_manager or (
				session_emp and apr and (apr.custom_line_manager == session_emp)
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

	pdp_counts = {"completed": 0, "in_progress": 0, "draft": 0, "not_started": 0}
	for row in scoped_all_for_pdp(employees, by_employee, sees_all, session_emp, pdp_by_employee):
		pdp_counts[row] += 1

	return {
		"year": year,
		"cycle": cycle,
		"pdp_counts": pdp_counts,
		"form_ref": "NUTC-P22-F07.1 / F07.2 / F07.3 - Rev. 01 - 2026",
		"is_hr": is_hr,
		"is_gm": _is_gm(),
		"categories": CATEGORY_OPTIONS,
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

	doc.rate_goals_manually = 1

	# Default manager as appraiser when blank
	reports_to = _manager_of(employee)
	if not data.get("custom_appraiser") and reports_to:
		data["custom_appraiser"] = reports_to
	if not data.get("custom_line_manager") and reports_to:
		data["custom_line_manager"] = reports_to

	can_edit_form = bool(access.get("can_edit") or _is_hr())
	meta = frappe.get_meta("Appraisal")

	# Form category (F07.1 / F07.2 / F07.3) decides the competencies and weightages
	category = (
		data.get("category")
		if can_edit_form and data.get("category") in CATEGORY_CONFIG
		else (
			doc.get("custom_appraisal_category")
			or category_for_designation(
				doc.get("designation") or frappe.db.get_value("Employee", employee, "designation")
			)
		)
	)
	cfg = get_category_config(category)
	doc.appraisal_template = cfg["template"]
	if meta.has_field("custom_appraisal_category"):
		doc.custom_appraisal_category = category

	if can_edit_form:
		for field in (
			"custom_appraisal_year",
			"custom_division",
			"custom_appraiser",
			"custom_appraiser_name",
			"custom_line_manager",
			"custom_line_manager_name",
		):
			if meta.has_field(field):
				doc.set(field, data.get(field) or "")
		for field in APPRAISER_FIELDS:
			if meta.has_field(field):
				doc.set(field, data.get(field) or "")
		doc.remarks = data.get("custom_appraiser_comments") or data.get("remarks") or ""

		sent = {r.get("kra"): r for r in data.get("goals") or []}
		doc.set("goals", [])
		points_total = 0.0
		star_total = 0.0
		for comp in cfg["competencies"]:
			row = sent.get(comp["kra"]) or {}
			weight = flt(comp["per_weightage"])  # weightage is fixed by the form, never by the client
			# Portal sends points (0..weight) and/or HRMS score (0..5)
			if row.get("points") not in (None, ""):
				points = flt(row.get("points"))
			else:
				raw = flt(row.get("score"))
				points = raw if raw > 5 else (raw / 5.0 * weight if weight else 0)

			if points < 0:
				points = 0
			if weight and points > weight:
				frappe.throw(
					_("Rating for {0} cannot exceed weightage ({1})").format(comp["kra"], cint(weight))
				)

			score = flt((points / weight) * 5, 3) if weight else 0  # HRMS 0-5
			earned = flt(score) * weight / 100.0
			points_total += points
			star_total += earned
			doc.append(
				"goals",
				{
					"kra": comp["kra"],
					"per_weightage": weight,
					"score": score,
					"score_earned": earned,
					"custom_remarks": row.get("custom_remarks") or "",
				},
			)

		# total_score stays on HRMS 0-5 scale; overall % = sum of weightage points
		doc.total_score = flt(star_total, 3)
		doc.final_score = doc.total_score
		pct = flt(points_total, 2)
		if meta.has_field("custom_score_percentage"):
			doc.custom_score_percentage = pct
		if meta.has_field("custom_performance_band"):
			doc.custom_performance_band = get_band(pct)

	# Appraisee comments: employee, appraiser or HR
	if can_edit_form or access.get("is_employee"):
		for field in EMPLOYEE_NOTE_FIELDS:
			if meta.has_field(field):
				doc.set(field, data.get(field) or "")

	# Section IX: GM only
	if access.get("can_edit_gm"):
		for field in GM_FIELDS:
			if meta.has_field(field):
				doc.set(field, data.get(field) or "")

	# Signatures — only the allowed role may update each pad
	_apply_signature(doc, data, access, "employee", "can_sign_employee")
	_apply_signature(doc, data, access, "appraiser", "can_sign_appraiser")
	_apply_signature(doc, data, access, "line_manager", "can_sign_line_manager")
	_apply_signature(doc, data, access, "gm", "can_sign_gm")

	doc.save(ignore_permissions=True)
	frappe.db.commit()
	return _serialize_appraisal(frappe.get_doc("Appraisal", doc.name))


def _apply_signature(doc, data, access, role_key: str, perm_key: str):
	"""Update signature + signed_on when the caller is allowed for that role."""
	sig_field = f"custom_{role_key}_signature"
	date_field = f"custom_{role_key}_signed_on"
	if not frappe.get_meta("Appraisal").has_field(sig_field):
		return
	hr_override = access.get("is_hr") and role_key != "gm"
	if not access.get(perm_key) and not hr_override:
		return

	new_sig = (data.get(sig_field) or "").strip()
	old_sig = (doc.get(sig_field) or "").strip()
	if new_sig == old_sig:
		return
	doc.set(sig_field, new_sig)
	if new_sig:
		doc.set(date_field, frappe.utils.now())
	else:
		doc.set(date_field, None)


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
