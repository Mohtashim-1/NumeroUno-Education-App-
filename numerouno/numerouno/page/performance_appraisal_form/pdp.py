# Copyright (c) 2026, NumeroUNO and contributors
# License: MIT

"""Personal Development Plan (NUTC-P22-F17) API for the Performance Appraisal Portal.

Access
- Employee: own PDP (edit + sign)
- Line manager (reports_to / appraisal line manager): PDP of their team (edit + sign)
- HR (HR Manager / HR User / System Manager): everything (edit + sign as HR)
- General Manager / appraisal users: view
"""

from __future__ import annotations

import json

import frappe
from frappe import _
from frappe.utils import cint, flt, getdate, now, today

from numerouno.numerouno.hr.appraisal_setup import (
	CATEGORY_CONFIG,
	PDP_FORM_REF,
	category_for_designation,
	get_category_config,
)
from numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form import (
	CYCLE_PREFIX,
	_is_gm,
	_is_hr,
	_session_employee,
)

DOCTYPE = "Personal Development Plan"
HR_SIGN_ROLES = {"System Manager", "HR Manager", "HR User"}

OBJECTIVE_METHODS = ["Training", "Certification", "Coaching", "On-the-Job", "Self-Learning"]
PRIORITIES = ["High", "Medium", "Low"]


def _is_hr_signer() -> bool:
	if frappe.session.user == "Administrator":
		return True
	return bool(set(frappe.get_roles()) & HR_SIGN_ROLES)


def _line_manager_of(doc) -> str:
	return (
		doc.get("line_manager") or frappe.db.get_value("Employee", doc.get("employee"), "reports_to") or ""
	)


def _access(doc) -> dict:
	emp = _session_employee()
	is_hr = _is_hr()
	hr_signer = _is_hr_signer()
	is_employee = bool(emp and emp == doc.get("employee"))
	lm = _line_manager_of(doc)
	is_lm = bool(emp and lm and emp == lm)
	is_gm = _is_gm()
	completed = doc.get("status") == "Completed"
	can_view = is_hr or is_gm or is_employee or is_lm
	can_edit = (is_employee or is_lm or is_hr) and (not completed or hr_signer)
	return {
		"is_hr": is_hr,
		"is_gm": is_gm,
		"is_employee": is_employee,
		"is_line_manager": is_lm,
		"can_view": can_view,
		"can_edit": can_edit,
		"can_edit_review": is_lm or is_hr,
		"can_sign_employee": is_employee or hr_signer,
		"can_sign_line_manager": is_lm or hr_signer,
		"can_sign_hr": hr_signer,
		"session_employee": emp,
	}


def _year(year=None) -> int:
	return int(year or getdate(today()).year)


def _appraisal_for(employee: str, year: int):
	name = frappe.db.get_value(
		"Appraisal",
		{"employee": employee, "appraisal_cycle": f"{CYCLE_PREFIX}{year}", "docstatus": ["<", 2]},
		"name",
	)
	return frappe.get_doc("Appraisal", name) if name else None


def _suggestions(appraisal) -> dict:
	"""Strengths / development areas derived from the competency ratings of the appraisal."""
	strengths, gaps = [], []
	for row in appraisal.goals or []:
		weight = flt(row.per_weightage)
		if not weight or not flt(row.score):
			continue
		ratio = flt(row.score) / 5.0
		if ratio >= 0.8:
			strengths.append(row.kra)
		elif ratio < 0.65:
			gaps.append(row.kra)
	return {"key_strengths": "\n".join(strengths), "development_areas": "\n".join(gaps)}


def _serialize(doc) -> dict:
	access = _access(doc)
	return {
		"name": doc.get("name"),
		"employee": doc.get("employee"),
		"employee_name": doc.get("employee_name"),
		"role_category": doc.get("role_category") or "",
		"department": doc.get("department") or "",
		"appraisal_year": doc.get("appraisal_year") or "",
		"line_manager": doc.get("line_manager") or "",
		"line_manager_name": doc.get("line_manager_name") or "",
		"appraisal": doc.get("appraisal") or "",
		"status": doc.get("status") or "Draft",
		"key_strengths": doc.get("key_strengths") or "",
		"development_areas": doc.get("development_areas") or "",
		"objectives": [
			{
				"objective": r.get("objective") or "",
				"method": r.get("method") or "",
				"target_date": str(r.get("target_date") or ""),
				"success_indicator": r.get("success_indicator") or "",
			}
			for r in doc.get("objectives") or []
		],
		"training_plan": [
			{
				"course": r.get("course") or "",
				"priority": r.get("priority") or "",
				"planned_period": r.get("planned_period") or "",
				"linked_to_role": r.get("linked_to_role") or "",
			}
			for r in doc.get("training_plan") or []
		],
		"assignments": [
			{
				"assignment": r.get("assignment") or "",
				"learning_outcome": r.get("learning_outcome") or "",
				"timeline": r.get("timeline") or "",
			}
			for r in doc.get("assignments") or []
		],
		"support_manager": doc.get("support_manager") or "",
		"support_budget": doc.get("support_budget") or "",
		"support_tools": doc.get("support_tools") or "",
		"midyear_review": doc.get("midyear_review") or "",
		"midyear_review_date": str(doc.get("midyear_review_date") or ""),
		"employee_signature": doc.get("employee_signature") or "",
		"employee_signed_on": str(doc.get("employee_signed_on") or ""),
		"line_manager_signature": doc.get("line_manager_signature") or "",
		"line_manager_signed_on": str(doc.get("line_manager_signed_on") or ""),
		"hr_name": doc.get("hr_name") or "",
		"hr_signature": doc.get("hr_signature") or "",
		"hr_signed_on": str(doc.get("hr_signed_on") or ""),
		"form_ref": PDP_FORM_REF,
		"methods": OBJECTIVE_METHODS,
		"priorities": PRIORITIES,
		"access": access,
	}


def _blank(employee: str, year: int) -> dict:
	emp = frappe.db.get_value(
		"Employee",
		employee,
		["name", "employee_name", "department", "designation", "reports_to"],
		as_dict=True,
	)
	if not emp:
		frappe.throw(_("Employee {0} not found").format(employee))

	appraisal = _appraisal_for(employee, year)
	category = (appraisal.get("custom_appraisal_category") if appraisal else None) or category_for_designation(
		emp.designation
	)
	lm = (appraisal.get("custom_line_manager") if appraisal else None) or emp.reports_to or ""
	hints = _suggestions(appraisal) if appraisal else {}

	doc = frappe._dict(
		{
			"doctype": DOCTYPE,
			"name": None,
			"employee": emp.name,
			"employee_name": emp.employee_name,
			"role_category": get_category_config(category)["pdp_role"],
			"department": emp.department or "",
			"appraisal_year": str(year),
			"line_manager": lm,
			"line_manager_name": (frappe.db.get_value("Employee", lm, "employee_name") if lm else "") or "",
			"appraisal": appraisal.name if appraisal else "",
			"status": "Draft",
			"key_strengths": hints.get("key_strengths", ""),
			"development_areas": hints.get("development_areas", ""),
			"objectives": [],
			"training_plan": [],
			"assignments": [],
		}
	)
	return _serialize(doc)


@frappe.whitelist()
def get_pdp_form(docname=None, employee=None, year=None):
	year = _year(year)
	if docname:
		if not frappe.db.exists(DOCTYPE, docname):
			frappe.throw(_("PDP {0} not found").format(docname))
		doc = frappe.get_doc(DOCTYPE, docname)
		if not _access(doc)["can_view"]:
			frappe.throw(_("Not permitted to view this PDP"), frappe.PermissionError)
		return _serialize(doc)

	if not employee:
		frappe.throw(_("Employee is required"))

	existing = frappe.db.get_value(
		DOCTYPE, {"employee": employee, "appraisal_year": str(year)}, "name"
	)
	if existing:
		return get_pdp_form(docname=existing)

	payload = _blank(employee, year)
	if not payload["access"]["can_view"]:
		frappe.throw(_("Not permitted to create a PDP for this employee"), frappe.PermissionError)
	return payload


def _apply_signature(doc, data, access, role_key: str, perm_key: str):
	sig_field = f"{role_key}_signature"
	date_field = f"{role_key}_signed_on"
	if not access.get(perm_key):
		return
	new_sig = (data.get(sig_field) or "").strip()
	old_sig = (doc.get(sig_field) or "").strip()
	if new_sig == old_sig:
		return
	doc.set(sig_field, new_sig)
	doc.set(date_field, now() if new_sig else None)


@frappe.whitelist()
def save_pdp(data):
	if isinstance(data, str):
		data = json.loads(data)

	employee = data.get("employee")
	if not employee:
		frappe.throw(_("Employee is required"))
	year = _year(data.get("appraisal_year"))

	name = data.get("name") or frappe.db.get_value(
		DOCTYPE, {"employee": employee, "appraisal_year": str(year)}, "name"
	)
	if name:
		doc = frappe.get_doc(DOCTYPE, name)
	else:
		doc = frappe.new_doc(DOCTYPE)
		doc.employee = employee
		doc.appraisal_year = str(year)
		blank = _blank(employee, year)
		for field in ("role_category", "department", "line_manager", "line_manager_name", "appraisal"):
			doc.set(field, blank.get(field))

	access = _access(doc)
	if not (access["can_view"] or not name and (access["is_hr"] or access["can_edit"])):
		frappe.throw(_("Not permitted to edit this PDP"), frappe.PermissionError)
	if not name:
		# creation: HR, the employee or the employee's line manager
		emp_row = frappe.db.get_value("Employee", employee, "reports_to")
		session_emp = _session_employee()
		if not (access["is_hr"] or session_emp == employee or (session_emp and session_emp == emp_row)):
			frappe.throw(_("Not permitted to create this PDP"), frappe.PermissionError)
		access.update(
			{
				"can_edit": True,
				"can_sign_employee": session_emp == employee or _is_hr_signer(),
				"can_sign_line_manager": (session_emp and session_emp == emp_row) or _is_hr_signer(),
			}
		)

	if access["can_edit"]:
		for field in ("key_strengths", "development_areas", "support_manager", "support_budget", "support_tools"):
			doc.set(field, data.get(field) or "")

		doc.set("objectives", [])
		for row in data.get("objectives") or []:
			if not any((row.get(k) or "").strip() for k in ("objective", "success_indicator")):
				continue
			method = row.get("method") if row.get("method") in OBJECTIVE_METHODS else ""
			doc.append(
				"objectives",
				{
					"objective": row.get("objective") or "",
					"method": method,
					"target_date": row.get("target_date") or None,
					"success_indicator": row.get("success_indicator") or "",
				},
			)

		doc.set("training_plan", [])
		for row in data.get("training_plan") or []:
			if not (row.get("course") or "").strip():
				continue
			doc.append(
				"training_plan",
				{
					"course": row.get("course"),
					"priority": row.get("priority") if row.get("priority") in PRIORITIES else "",
					"planned_period": row.get("planned_period") or "",
					"linked_to_role": row.get("linked_to_role") if row.get("linked_to_role") in ("Yes", "No") else "",
				},
			)

		doc.set("assignments", [])
		for row in data.get("assignments") or []:
			if not (row.get("assignment") or "").strip():
				continue
			doc.append(
				"assignments",
				{
					"assignment": row.get("assignment"),
					"learning_outcome": row.get("learning_outcome") or "",
					"timeline": row.get("timeline") or "",
				},
			)

	if access["can_edit_review"]:
		doc.midyear_review = data.get("midyear_review") or ""
		doc.midyear_review_date = data.get("midyear_review_date") or None

	if access["can_sign_hr"]:
		doc.hr_name = data.get("hr_name") or doc.get("hr_name") or ""

	_apply_signature(doc, data, access, "employee", "can_sign_employee")
	_apply_signature(doc, data, access, "line_manager", "can_sign_line_manager")
	_apply_signature(doc, data, access, "hr", "can_sign_hr")
	if doc.get("hr_signature") and not doc.get("hr_name"):
		doc.hr_name = frappe.utils.get_fullname(frappe.session.user)

	doc.save(ignore_permissions=True)
	frappe.db.commit()
	return _serialize(frappe.get_doc(DOCTYPE, doc.name))
