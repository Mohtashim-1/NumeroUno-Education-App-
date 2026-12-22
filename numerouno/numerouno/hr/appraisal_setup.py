# Copyright (c) 2026, NumeroUNO and contributors
# License: MIT

"""Set up the NUTC Performance Appraisal Form (NUTC-EOMS-P22-F07.1) in ERPNext/HRMS.

The paper form is mapped onto standard HRMS Appraisal doctypes:

- Section I  (Appraisal Information) -> Appraisal fields + custom fields
- Section II (Rating Scale)          -> printed as reference + performance band calculation
- Section III(Rating by Appraiser)   -> Appraisal Template KRAs (competency + weightage),
                                        rated manually by the appraiser on a 0-5 scale
                                        (score x weightage -> weighted % out of 100)

Run with:
    bench --site <site> execute numerouno.numerouno.hr.appraisal_setup.setup
"""

from __future__ import annotations

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
from frappe.utils import flt, getdate, today

COMPANY = "Numero Uno Training and Consulting LLC"
TEMPLATE_NAME = "NUTC Performance Appraisal"  # legacy (2025) template, kept for old records
PRINT_FORMAT_NAME = "NUTC Performance Appraisal Form"
CLIENT_SCRIPT_NAME = "NUTC Appraisal Performance Band"
FORM_REF = "NUTC-P22-F07.1 - Rev. 1 - August 2025"  # legacy reference
APPRAISAL_ROLE = "NUTC Appraisal User"
APPRAISAL_USERS = {
	"Minhaj": "m.mashood@numerouno-me.com",
	"Vinod": "sales@nutc.ae",
	"Ahmed": "a.mamdouh@numerouno-me.com",
	"Monis": "sales1@nutc.ae",
	"Nayab": "n.jahangir@numerouno-me.com",
	"Samy": "s.fathallah@nutc.ae",
	"Nanda": "n.gopal@numerouno-me.com",
}

# (competency, description, weightage %) -- Section III of the form. Weightages total 100.
COMPETENCIES = [
	(
		"HSE Performance",
		"Works in a safe manner, aware of safety of others, able to identify hazards and take "
		"proper control based on the company's hierarchy of control; can participate in safety discussions.",
		10,
	),
	(
		"Role Specific Job Skills",
		"Aptitudes, talent, knowledge and training needed to perform well at the job.",
		20,
	),
	(
		"Technical Competence",
		"Demonstrates effective application of required knowledge and skills.",
		15,
	),
	(
		"Proactive",
		"Able to identify potential challenges before they arise. Does not wait for instructions; "
		"instead, takes the lead to contribute and enhance team dynamics.",
		10,
	),
	(
		"Innovative",
		"Can come up with innovative ideas to enhance performance and work operations.",
		5,
	),
	(
		"Versatility & Adaptability",
		"Learns new methods and techniques quickly, responds readily to new situations.",
		5,
	),
	(
		"Problem Solving/Judgement",
		"Sizes up problems quickly, makes prompt, sound decisions after analysing relevant facts.",
		5,
	),
	(
		"Administrative/Organising Ability",
		"Arranges work for most effective handling of tasks, uses time efficiently.",
		5,
	),
	(
		"Communication Skills",
		"Expresses ideas clearly in speech and writing, listens effectively, keeps others informed as appropriate.",
		5,
	),
	("Punctuality", "Always reports for watch/duty on time.", 5),
	("Productivity", "Gets things done, maintains required standard for quality and quantity.", 10),
	(
		"Personal Development",
		"Invests in career development via identifying strengths, weaknesses and goals to develop; "
		"engages in continuous learning, seeking mentorship and challenging assignments.",
		5,
	),
]

# ---------------------------------------------------------------------------
# 2026 objective-based forms (F07.1 Admin, F07.2 Instructor/Inspector/Consultant,
# F07.3 Management) -- same competencies, category-specific weightages (total 100).
# ---------------------------------------------------------------------------
GM_DESIGNATION = "General Manager"

GROUP_HSE = "HSE PERFORMANCE"
GROUP_FUNCTIONAL = "FUNCTIONAL COMPETENCIES"
GROUP_BEHAVIORAL = "BEHAVIORAL & PERFORMANCE COMPETENCIES"
GROUP_ORDER = [GROUP_HSE, GROUP_FUNCTIONAL, GROUP_BEHAVIORAL]

CAT_ADMIN = "Admin/Support"
CAT_INSTRUCTOR = "Instructor/Inspector/Consultant"
CAT_MANAGEMENT = "Management"
CATEGORY_OPTIONS = [CAT_ADMIN, CAT_INSTRUCTOR, CAT_MANAGEMENT]

# (kra title, group, description lines)
COMPETENCY_LIBRARY = [
	(
		"HSE Performance",
		GROUP_HSE,
		[
			"Performs work assignments in a safe manner",
			"Aware of safety of self and others",
			"Able to identify and report hazards and take proper control based on the company's hierarchy of control",
			"Able to follow HSE related procedures",
			"Can participate effectively in safety discussions",
		],
	),
	(
		"Technical Competences",
		GROUP_FUNCTIONAL,
		[
			"Possesses job specific knowledge",
			"Demonstrates effective application of required knowledge and skills",
		],
	),
	(
		"Proactive",
		GROUP_BEHAVIORAL,
		[
			"Able to identify potential challenges & take initiatives to improve processes",
			"Anticipates problems",
			"Seeks feedback",
		],
	),
	(
		"Productivity",
		GROUP_BEHAVIORAL,
		[
			"Achieves goals making progress on important tasks",
			"Task oriented",
			"Gets things done effectively & efficiently",
			"Uses time wisely to maximize output",
			"Maintains required standard for quality and quantity",
		],
	),
	(
		"Adaptability",
		GROUP_BEHAVIORAL,
		["Learns new methods and techniques quickly", "Responds readily to new situations"],
	),
	(
		"Problem Solving & Decision Making",
		GROUP_BEHAVIORAL,
		["Sizes up problems quickly", "Makes prompt, sound decisions after analysing relevant facts"],
	),
	(
		"Planning & Organizing",
		GROUP_BEHAVIORAL,
		[
			"Plans ahead and prioritizes what to be achieved",
			"Focuses on important tasks",
			"Allocates time and resources effectively",
			"Resource management",
			"Deadline oriented",
		],
	),
	(
		"Communication Skills",
		GROUP_BEHAVIORAL,
		[
			"Expresses ideas clearly in speech & writing",
			"Listens actively and responds thoroughly",
			"Keeps others informed as appropriate",
		],
	),
	(
		"Punctuality",
		GROUP_BEHAVIORAL,
		["Reports to work on time", "Respects other's time", "Shows up ready to work"],
	),
	(
		"Personal Development",
		GROUP_BEHAVIORAL,
		[
			"Invests in career development via identifying strengths, weakness and goals to develop",
			"Engages in continuous learning and acquiring new skills",
			"Seeks mentorship and challenging assignments",
		],
	),
]

# weightage per competency, in COMPETENCY_LIBRARY order
CATEGORY_CONFIG = {
	CAT_ADMIN: {
		"code": "F07.1",
		"form_ref": "NUTC-P22-F07.1 - Rev. 01 - 2026",
		"title": "PERFORMANCE APPRAISAL FORM (ADMIN/SUPPORT)",
		"template": "NUTC Appraisal 2026 - Admin/Support",
		"pdp_role": "Admin",
		"weights": [15, 20, 8, 16, 6, 6, 8, 10, 4, 7],
	},
	CAT_INSTRUCTOR: {
		"code": "F07.2",
		"form_ref": "NUTC-P22-F07.2 - Rev. 01 - 2026",
		"title": "PERFORMANCE APPRAISAL FORM (INSTRUCTOR / INSPECTOR / CONSULTANT)",
		"template": "NUTC Appraisal 2026 - Instructor/Inspector/Consultant",
		"pdp_role": "Instructor",
		"weights": [18, 30, 8, 8, 5, 5, 5, 12, 3, 6],
	},
	CAT_MANAGEMENT: {
		"code": "F07.3",
		"form_ref": "NUTC-P22-F07.3 - Rev. 01 - 2026",
		"title": "PERFORMANCE APPRAISAL FORM (MANAGEMENT)",
		"template": "NUTC Appraisal 2026 - Management",
		"pdp_role": "Management",
		"weights": [15, 20, 10, 10, 5, 12, 10, 10, 3, 5],
	},
}

for _cat, _cfg in CATEGORY_CONFIG.items():
	assert sum(_cfg["weights"]) == 100, _cat

PDP_FORM_REF = "NUTC-P22-F17 - Rev. 0 - 2026"

INSTRUCTOR_WORDS = ("trainer", "instructor", "inspector", "consultant", "assessor", "examiner")


def category_for_designation(designation: str | None) -> str:
	"""Pick the 2026 appraisal template from the employee designation."""
	d = (designation or "").strip().lower()
	if not d:
		return CAT_ADMIN
	if "manager" in d:
		return CAT_MANAGEMENT
	if any(w in d for w in INSTRUCTOR_WORDS):
		return CAT_INSTRUCTOR
	return CAT_ADMIN


def get_category_config(category: str | None) -> dict:
	"""Full competency list (with group/description/weight) for one category."""
	category = category if category in CATEGORY_CONFIG else CAT_ADMIN
	cfg = CATEGORY_CONFIG[category]
	competencies = []
	for (title, group, lines), weight in zip(COMPETENCY_LIBRARY, cfg["weights"]):
		competencies.append(
			{
				"kra": title,
				"group": group,
				"description": "\n".join(lines),
				"per_weightage": weight,
			}
		)
	return {
		"category": category,
		"code": cfg["code"],
		"form_ref": cfg["form_ref"],
		"title": cfg["title"],
		"template": cfg["template"],
		"pdp_role": cfg["pdp_role"],
		"competencies": competencies,
	}


def all_category_configs() -> dict:
	return {cat: get_category_config(cat) for cat in CATEGORY_OPTIONS}


# (lower bound %, upper bound %, rating, description) -- Section II of the form
RATING_BANDS = [
	(90, None, "Outstanding", "Performance is consistently superior and significantly exceeds position requirements."),
	(80, 90, "Exceeding", "Performance frequently exceeds position requirements."),
	(65, 80, "Proficient", "Performance consistently meets position requirements."),
	(50, 65, "Inconsistent", "Performance meets some, but not all position requirements."),
	(
		None,
		50,
		"Unsatisfactory",
		"Performance consistently fails to meet minimum position requirement; employee lacks skills "
		"required or fails to utilize necessary skills.",
	),
]


def get_band(percentage: float) -> str:
	"""Map an overall percentage onto the Section II rating scale."""
	pct = float(percentage or 0)
	for lower, upper, rating, _desc in RATING_BANDS:
		if (lower is None or pct >= lower) and (upper is None or pct < upper):
			return rating
	return ""


def create_kras():
	"""KRAs for the 2026 competencies (shared by the three category templates)."""
	for title, _group, lines in COMPETENCY_LIBRARY:
		description = "\n".join(lines)
		if frappe.db.exists("KRA", title):
			doc = frappe.get_doc("KRA", title)
			doc.description = description
			doc.save(ignore_permissions=True)
		else:
			frappe.get_doc(
				{"doctype": "KRA", "title": title, "description": description}
			).insert(ignore_permissions=True)


def create_feedback_criteria():
	"""Same competencies re-used for line manager / reviewer feedback ratings."""
	for title, _group, _lines in COMPETENCY_LIBRARY:
		if not frappe.db.exists("Employee Feedback Criteria", title):
			frappe.get_doc(
				{"doctype": "Employee Feedback Criteria", "criteria": title}
			).insert(ignore_permissions=True)


def create_appraisal_templates() -> list[str]:
	"""One Appraisal Template per 2026 form (F07.1 / F07.2 / F07.3)."""
	names = []
	for category in CATEGORY_OPTIONS:
		cfg = get_category_config(category)
		name = cfg["template"]
		if frappe.db.exists("Appraisal Template", name):
			doc = frappe.get_doc("Appraisal Template", name)
		else:
			doc = frappe.new_doc("Appraisal Template")
			doc.template_title = name

		doc.description = (
			f"{cfg['title']} - {cfg['form_ref']}. "
			"Each competency is rated from 0 up to its weightage; the total is out of 100."
		)
		doc.set("goals", [])
		doc.set("rating_criteria", [])
		for row in cfg["competencies"]:
			doc.append("goals", {"key_result_area": row["kra"], "per_weightage": row["per_weightage"]})
			doc.append("rating_criteria", {"criteria": row["kra"], "per_weightage": row["per_weightage"]})
		doc.save(ignore_permissions=True)
		names.append(doc.name)
	return names


def assign_template_to_designations():
	"""Default Appraisal Template per designation based on its 2026 category."""
	count = 0
	for designation in frappe.get_all("Designation", pluck="name"):
		template = get_category_config(category_for_designation(designation))["template"]
		frappe.db.set_value(
			"Designation", designation, "appraisal_template", template, update_modified=False
		)
		count += 1
	return count


def migrate_appraisals_to_2026_forms(cycle: str | None = None) -> dict:
	"""Move draft appraisals of the cycle onto the category-specific 2026 form.

	Keeps any rating already given to a competency (as a 0-5 star value, so it stays
	proportional to the new weightage) and the remarks.
	"""
	year = getdate(today()).year
	cycle = cycle or f"NUTC Appraisal {year}"
	moved = skipped = 0
	for row in frappe.get_all(
		"Appraisal",
		filters={"appraisal_cycle": cycle, "docstatus": 0},
		fields=["name", "designation"],
	):
		doc = frappe.get_doc("Appraisal", row.name)
		category = doc.get("custom_appraisal_category") or category_for_designation(doc.designation)
		cfg = get_category_config(category)
		current = {g.kra: g for g in doc.goals or []}

		already_ok = (
			doc.get("custom_appraisal_category") == category
			and doc.appraisal_template == cfg["template"]
			and len(current) == len(cfg["competencies"])
			and all(c["kra"] in current for c in cfg["competencies"])
		)
		if already_ok:
			skipped += 1
			continue

		doc.set("goals", [])
		stars_total = 0.0
		points_total = 0.0
		for comp in cfg["competencies"]:
			prev = current.get(comp["kra"])
			score = flt(prev.score) if prev else 0
			weight = comp["per_weightage"]
			earned = score * weight / 100.0
			stars_total += earned
			points_total += score / 5.0 * weight
			doc.append(
				"goals",
				{
					"kra": comp["kra"],
					"per_weightage": weight,
					"score": score,
					"score_earned": earned,
					"custom_remarks": (prev.get("custom_remarks") if prev else "") or "",
				},
			)
		doc.appraisal_template = cfg["template"]
		doc.custom_appraisal_category = category
		doc.total_score = flt(stars_total, 3)
		doc.final_score = doc.total_score
		doc.custom_score_percentage = flt(points_total, 2)
		doc.custom_performance_band = get_band(points_total) if points_total else ""
		doc.save(ignore_permissions=True)
		moved += 1
	frappe.db.commit()
	return {"moved": moved, "unchanged": skipped}


def _ensure_role_perm(role: str, doctype: str, rights: dict):
	"""Upsert a Custom DocPerm row for role/doctype."""
	if not frappe.db.exists("Role", role):
		return
	filters = {"parent": doctype, "role": role, "permlevel": 0}
	name = frappe.db.get_value("Custom DocPerm", filters, "name")
	doc = frappe.get_doc("Custom DocPerm", name) if name else frappe.new_doc("Custom DocPerm")
	doc.parent = doctype
	doc.role = role
	doc.permlevel = 0
	for field in (
		"select",
		"read",
		"write",
		"create",
		"delete",
		"submit",
		"cancel",
		"amend",
		"report",
		"export",
		"import",
		"share",
		"print",
		"email",
	):
		doc.set(field, rights.get(field, 0))
	doc.save(ignore_permissions=True)


def assign_managers_as_appraisers(cycle: str | None = None):
	"""Set Appraiser = Employee.reports_to (manager) on appraisals missing an appraiser."""
	year = getdate(today()).year
	cycle = cycle or f"NUTC Appraisal {year}"
	updated = 0
	rows = frappe.get_all(
		"Appraisal",
		filters={"appraisal_cycle": cycle, "docstatus": ["<", 2]},
		fields=["name", "employee", "custom_appraiser", "custom_line_manager"],
	)
	for row in rows:
		reports_to = frappe.db.get_value("Employee", row.employee, "reports_to")
		if not reports_to:
			continue
		manager_name = frappe.db.get_value("Employee", reports_to, "employee_name") or ""
		values = {}
		if not row.custom_appraiser:
			values["custom_appraiser"] = reports_to
			values["custom_appraiser_name"] = manager_name
		if not row.custom_line_manager:
			values["custom_line_manager"] = reports_to
			values["custom_line_manager_name"] = manager_name
		if values:
			frappe.db.set_value("Appraisal", row.name, values, update_modified=False)
			updated += 1
	frappe.db.commit()
	return updated


def grant_appraisal_access(users: dict[str, str] | None = None):
	"""Grant appraisal-only Desk access without granting broad HR User permissions."""
	users = users or APPRAISAL_USERS

	if not frappe.db.exists("Role", APPRAISAL_ROLE):
		frappe.get_doc(
			{
				"doctype": "Role",
				"role_name": APPRAISAL_ROLE,
				"desk_access": 1,
			}
		).insert(ignore_permissions=True)

	permissions = {
		"Appraisal": {
			"read": 1,
			"write": 1,
			"create": 1,
			"submit": 1,
			"report": 1,
			"print": 1,
			"email": 1,
			"share": 1,
		},
		"Appraisal Cycle": {"read": 1, "report": 1},
		"Appraisal Template": {"read": 1, "select": 1},
		"KRA": {"read": 1, "select": 1},
		"Employee Feedback Criteria": {"read": 1, "select": 1},
		"Employee Performance Feedback": {
			"read": 1,
			"write": 1,
			"create": 1,
			"submit": 1,
			"report": 1,
			"print": 1,
		},
	}

	# Employees can view/sign their own appraisal via the portal (API enforces scope).
	_ensure_role_perm(
		"Employee",
		"Appraisal",
		{"read": 1, "write": 1, "print": 1, "report": 1},
	)

	# A Custom DocPerm on a doctype makes Frappe ignore ALL of its standard DocPerms, so
	# carry the standard role permissions over first or HR User/Manager etc. lose access.
	for doctype in permissions:
		if frappe.db.exists("Custom DocPerm", {"parent": doctype, "role": ["!=", APPRAISAL_ROLE]}):
			continue
		for perm in frappe.get_all("DocPerm", filters={"parent": doctype}, fields="*"):
			if perm.role == APPRAISAL_ROLE or frappe.db.exists(
				"Custom DocPerm", {"parent": doctype, "role": perm.role, "permlevel": perm.permlevel}
			):
				continue
			copy = frappe.new_doc("Custom DocPerm")
			for key, value in perm.items():
				if key not in ("name", "creation", "modified", "modified_by", "owner", "idx", "docstatus"):
					copy.set(key, value)
			copy.parent = doctype
			copy.save(ignore_permissions=True)

	for doctype, rights in permissions.items():
		filters = {"parent": doctype, "role": APPRAISAL_ROLE, "permlevel": 0}
		name = frappe.db.get_value("Custom DocPerm", filters, "name")
		doc = frappe.get_doc("Custom DocPerm", name) if name else frappe.new_doc("Custom DocPerm")
		doc.parent = doctype
		doc.role = APPRAISAL_ROLE
		doc.permlevel = 0
		for field in (
			"select",
			"read",
			"write",
			"create",
			"delete",
			"submit",
			"cancel",
			"amend",
			"report",
			"export",
			"import",
			"share",
			"print",
			"email",
		):
			doc.set(field, rights.get(field, 0))
		doc.save(ignore_permissions=True)

	assigned = []
	for display_name, user_id in users.items():
		if not frappe.db.exists("User", {"name": user_id, "enabled": 1}):
			frappe.throw(f"Enabled user not found for {display_name}: {user_id}")
		user = frappe.get_doc("User", user_id)
		user.add_roles(APPRAISAL_ROLE)
		assigned.append(user_id)

	frappe.clear_cache()
	return assigned


def create_custom_fields_for_form():
	fields = {
		"Appraisal": [
			{
				"fieldname": "custom_appraisal_year",
				"label": "Appraisal Year",
				"fieldtype": "Data",
				"insert_after": "designation",
				"in_standard_filter": 1,
				"description": "Section I of the appraisal form",
			},
			{
				"fieldname": "custom_division",
				"label": "Division",
				"fieldtype": "Data",
				"insert_after": "custom_appraisal_year",
			},
			{
				"fieldname": "custom_appraiser",
				"label": "Appraiser",
				"fieldtype": "Link",
				"options": "Employee",
				"insert_after": "custom_division",
			},
			{
				"fieldname": "custom_appraiser_name",
				"label": "Appraiser Name",
				"fieldtype": "Data",
				"fetch_from": "custom_appraiser.employee_name",
				"read_only": 1,
				"insert_after": "custom_appraiser",
			},
			{
				"fieldname": "custom_line_manager",
				"label": "Line Manager",
				"fieldtype": "Link",
				"options": "Employee",
				"insert_after": "custom_appraiser_name",
			},
			{
				"fieldname": "custom_line_manager_name",
				"label": "Line Manager Name",
				"fieldtype": "Data",
				"fetch_from": "custom_line_manager.employee_name",
				"read_only": 1,
				"insert_after": "custom_line_manager",
			},
			{
				"fieldname": "custom_score_percentage",
				"label": "Overall Performance Rating (%)",
				"fieldtype": "Percent",
				"read_only": 1,
				"insert_after": "final_score",
				"description": "Weighted appraiser score converted to a percentage",
			},
			{
				"fieldname": "custom_performance_band",
				"label": "Performance Band",
				"fieldtype": "Data",
				"read_only": 1,
				"insert_after": "custom_score_percentage",
				"in_list_view": 1,
				"in_standard_filter": 1,
			},
			{
				"fieldname": "custom_professional_development",
				"label": "Professional Development Identified",
				"fieldtype": "Small Text",
				"insert_after": "remarks",
			},
			{
				"fieldname": "custom_employee_signature",
				"label": "Employee Signature",
				"fieldtype": "Long Text",
				"insert_after": "custom_professional_development",
				"hidden": 1,
			},
			{
				"fieldname": "custom_employee_signed_on",
				"label": "Employee Signed On",
				"fieldtype": "Datetime",
				"insert_after": "custom_employee_signature",
				"read_only": 1,
			},
			{
				"fieldname": "custom_appraiser_signature",
				"label": "Appraiser Signature",
				"fieldtype": "Long Text",
				"insert_after": "custom_employee_signed_on",
				"hidden": 1,
			},
			{
				"fieldname": "custom_appraiser_signed_on",
				"label": "Appraiser Signed On",
				"fieldtype": "Datetime",
				"insert_after": "custom_appraiser_signature",
				"read_only": 1,
			},
			{
				"fieldname": "custom_line_manager_signature",
				"label": "Line Manager Signature",
				"fieldtype": "Long Text",
				"insert_after": "custom_appraiser_signed_on",
				"hidden": 1,
			},
			{
				"fieldname": "custom_line_manager_signed_on",
				"label": "Line Manager Signed On",
				"fieldtype": "Datetime",
				"insert_after": "custom_line_manager_signature",
				"read_only": 1,
			},
			{
				"fieldname": "custom_appraisal_category",
				"label": "Appraisal Form Category",
				"fieldtype": "Select",
				"options": "\n".join(CATEGORY_OPTIONS),
				"insert_after": "custom_appraisal_year",
				"in_standard_filter": 1,
				"description": "F07.1 Admin/Support, F07.2 Instructor/Inspector/Consultant, F07.3 Management",
			},
			{
				"fieldname": "custom_pdp_required",
				"label": "Mandatory PDP Required?",
				"fieldtype": "Select",
				"options": "\nYes\nNo",
				"insert_after": "custom_professional_development",
			},
			{
				"fieldname": "custom_appraisee_comments",
				"label": "Appraisee Comments",
				"fieldtype": "Small Text",
				"insert_after": "custom_pdp_required",
			},
			{
				"fieldname": "custom_appraiser_comments",
				"label": "Appraiser Comments",
				"fieldtype": "Small Text",
				"insert_after": "custom_appraisee_comments",
			},
			{
				"fieldname": "custom_gm_overall_assessment",
				"label": "GM: Overall Performance Assessment",
				"fieldtype": "Small Text",
				"insert_after": "custom_line_manager_signed_on",
			},
			{
				"fieldname": "custom_gm_values_alignment",
				"label": "GM: Alignment with Numero Uno Values & Culture",
				"fieldtype": "Small Text",
				"insert_after": "custom_gm_overall_assessment",
			},
			{
				"fieldname": "custom_gm_salary_review",
				"label": "GM: Salary Review Recommendation",
				"fieldtype": "Select",
				"options": "\nYes\nNo\nAs per Policy",
				"insert_after": "custom_gm_values_alignment",
			},
			{
				"fieldname": "custom_gm_bonus",
				"label": "GM: Bonus / Incentive / Gift",
				"fieldtype": "Select",
				"options": "\nYes\nNo\nAs per Policy",
				"insert_after": "custom_gm_salary_review",
			},
			{
				"fieldname": "custom_gm_promotion",
				"label": "GM: Promotion / Role Expansion",
				"fieldtype": "Select",
				"options": "\nYes\nNo\nFuture Consideration",
				"insert_after": "custom_gm_bonus",
			},
			{
				"fieldname": "custom_gm_pdp_approved",
				"label": "GM: PDP Approved",
				"fieldtype": "Select",
				"options": "\nYes\nRevise\nNot Required",
				"insert_after": "custom_gm_promotion",
			},
			{
				"fieldname": "custom_gm_notes",
				"label": "GM: Special Notes / Directives",
				"fieldtype": "Small Text",
				"insert_after": "custom_gm_pdp_approved",
			},
			{
				"fieldname": "custom_gm_name",
				"label": "GM Name",
				"fieldtype": "Data",
				"insert_after": "custom_gm_notes",
			},
			{
				"fieldname": "custom_gm_signature",
				"label": "GM Signature",
				"fieldtype": "Long Text",
				"insert_after": "custom_gm_name",
				"hidden": 1,
			},
			{
				"fieldname": "custom_gm_signed_on",
				"label": "GM Signed On",
				"fieldtype": "Datetime",
				"insert_after": "custom_gm_signature",
				"read_only": 1,
			},
		],
		"Appraisal Goal": [
			{
				"fieldname": "custom_remarks",
				"label": "Remarks",
				"fieldtype": "Small Text",
				"insert_after": "score_earned",
				"in_list_view": 1,
			}
		],
	}
	create_custom_fields(fields, update=True)


def create_client_script():
	code = """
frappe.ui.form.on("Appraisal", {
	refresh: set_nutc_performance_band,
	validate: set_nutc_performance_band,
	total_score: set_nutc_performance_band,
	final_score: set_nutc_performance_band,
});

function set_nutc_performance_band(frm) {
	const score = flt(frm.doc.final_score) || flt(frm.doc.total_score);
	const pct = flt(score * 20, 2);

	let band = "Unsatisfactory";
	if (pct >= 90) band = "Outstanding";
	else if (pct >= 80) band = "Exceeding";
	else if (pct >= 65) band = "Proficient";
	else if (pct >= 50) band = "Inconsistent";

	if (frm.doc.custom_score_percentage !== pct) {
		frm.set_value("custom_score_percentage", pct);
	}
	if (frm.doc.custom_performance_band !== band) {
		frm.set_value("custom_performance_band", band);
	}
}
""".strip()

	if frappe.db.exists("Client Script", CLIENT_SCRIPT_NAME):
		doc = frappe.get_doc("Client Script", CLIENT_SCRIPT_NAME)
	else:
		doc = frappe.new_doc("Client Script")
		doc.name = CLIENT_SCRIPT_NAME

	doc.dt = "Appraisal"
	doc.view = "Form"
	doc.enabled = 1
	doc.script = code
	doc.save(ignore_permissions=True)


def get_print_format_html() -> str:
	import json

	scale_rows = "".join(
		f"""<tr>
			<td class="c b">{_band_label(lower, upper)}</td>
			<td class="c">{rating}</td>
			<td>{desc}</td>
		</tr>"""
		for lower, upper, rating, desc in RATING_BANDS
	)

	group_of = {title: group for title, group, _lines in COMPETENCY_LIBRARY}
	cfg_map = {
		cat: {"title": cfg["title"], "form_ref": cfg["form_ref"]} for cat, cfg in CATEGORY_CONFIG.items()
	}
	default_cat = CAT_ADMIN
	group_order = json.dumps(GROUP_ORDER)
	band_names = json.dumps([r[2] for r in RATING_BANDS])

	head = (
		"{% set group_of = "
		+ json.dumps(group_of)
		+ " %}\n{% set cfg_map = "
		+ json.dumps(cfg_map)
		+ " %}\n{% set group_order = "
		+ group_order
		+ " %}\n{% set band_names = "
		+ band_names
		+ " %}\n{% set default_cat = "
		+ json.dumps(default_cat)
		+ " %}\n"
	)

	body = """
<style>
	.nutc-appraisal { font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; color: #000; }
	.nutc-appraisal table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
	.nutc-appraisal td, .nutc-appraisal th { border: 1px solid #000; padding: 4px 6px; vertical-align: top; }
	.nutc-appraisal .title { border: 2px solid #000; text-align: center; font-weight: bold;
		padding: 6px; margin-bottom: 12px; letter-spacing: .5px; font-size: 13px; }
	.nutc-appraisal .section { background: #efefef; border: 1px solid #000; text-align: center;
		font-weight: bold; padding: 4px; margin-bottom: 0; }
	.nutc-appraisal .group { background: #d9e8ee; text-align: left; font-weight: bold; }
	.nutc-appraisal th { background: #efefef; text-align: center; font-weight: bold; }
	.nutc-appraisal .c { text-align: center; }
	.nutc-appraisal .r { text-align: right; }
	.nutc-appraisal .b { font-weight: bold; }
	.nutc-appraisal .fill { min-height: 40px; white-space: pre-line; }
	.nutc-appraisal .desc { white-space: pre-line; }
	.nutc-appraisal .sig img { max-height: 38px; max-width: 100%; }
	.nutc-appraisal .foot { margin-top: 14px; font-size: 9px; text-align: left; }
	.nutc-appraisal .chk { margin-right: 14px; white-space: nowrap; }
</style>

{% set category = doc.get("custom_appraisal_category") or default_cat %}
{% set cfg = cfg_map.get(category) or cfg_map[default_cat] %}
{% set appraiser_designation = frappe.db.get_value("Employee", doc.custom_appraiser, "designation") if doc.custom_appraiser else "" %}
{% set rows = doc.goals if doc.goals else doc.appraisal_kra %}
{% set pct = doc.custom_score_percentage or ((doc.final_score or doc.total_score or 0) * 20) %}
{% set band = doc.custom_performance_band or ("Outstanding" if pct >= 90 else ("Exceeding" if pct >= 80
	else ("Proficient" if pct >= 65 else ("Inconsistent" if pct >= 50 else ("Unsatisfactory" if pct else ""))))) %}
{% macro box(on) %}{{ "&#9745;" if on else "&#9744;" }}{% endmacro %}

<div class="nutc-appraisal">
	<div class="title">{{ cfg.title }}</div>

	<div class="section">SECTION I : APPRAISAL INFORMATION</div>
	<table>
		<tr>
			<td width="30%"><b>Appraisee Name:</b><br>{{ doc.employee_name or "" }}</td>
			<td width="15%"><b>Emp. No.:</b><br>{{ doc.employee or "" }}</td>
			<td width="30%"><b>Appraiser Name:</b><br>{{ doc.custom_appraiser_name or "" }}</td>
			<td width="15%"><b>Emp. No.:</b><br>{{ doc.custom_appraiser or "" }}</td>
		</tr>
		<tr>
			<td colspan="2"><b>Position Title:</b> {{ doc.designation or "" }}</td>
			<td colspan="2"><b>Position Title:</b> {{ appraiser_designation or "" }}</td>
		</tr>
		<tr><td colspan="4"><b>Division:</b> {{ doc.custom_division or doc.department or "" }}</td></tr>
		<tr><td colspan="4"><b>Appraisal Year:</b> {{ doc.custom_appraisal_year or doc.appraisal_cycle or "" }}</td></tr>
	</table>

	<div class="section">SECTION II : RATING SCALE &amp; DESCRIPTION</div>
	<table>
		<tr>
			<th width="12%">Rating Scale</th>
			<th width="18%">Rating</th>
			<th>Description</th>
		</tr>
		""" + scale_rows + """
	</table>

	<div class="section">SECTION III : PERFORMANCE EVALUATION</div>
	<table>
		<tr>
			<th width="18%">COMPETENCY</th>
			<th width="38%">DESCRIPTION</th>
			<th width="8%">WEIGHT %</th>
			<th width="10%">RTG</th>
			<th width="26%">REMARKS</th>
		</tr>
		{% for group in group_order %}
		<tr><td colspan="5" class="group">{{ group }}</td></tr>
		{% set ns = namespace(points=0) %}
		{% for row in rows %}
			{% if group_of.get(row.kra) == group %}
			{% set points = ((row.get("score") or 0) | float) / 5 * (row.per_weightage | float) %}
			{% set ns.points = ns.points + points %}
			<tr>
				<td>{{ row.kra }}</td>
				<td class="desc">{{ frappe.db.get_value("KRA", row.kra, "description") or "" }}</td>
				<td class="c">{{ row.per_weightage | round(0) | int }}</td>
				<td class="c">{% if row.get("score") %}{{ points | round(1) }}{% endif %}</td>
				<td>{{ row.get("custom_remarks") or "" }}</td>
			</tr>
			{% endif %}
		{% endfor %}
		<tr><td colspan="3" class="r b">Score:</td><td class="c b">{{ ns.points | round(1) if ns.points else "" }}</td><td></td></tr>
		{% endfor %}
	</table>

	<div class="section">SECTION IV : TOTAL SCORE &amp; FINAL RATING</div>
	<table>
		<tr><td width="25%" class="b">TOTAL SCORE:</td><td>{% if pct %}{{ pct | round(1) }} / 100{% endif %}</td></tr>
		<tr><td class="b">FINAL RATING:</td><td>
			{% for name in band_names %}<span class="chk">{{ box(band == name) }} {{ name }}</span>{% endfor %}
		</td></tr>
	</table>

	<div class="section">SECTION V : PROFESSIONAL DEVELOPMENT (PDP LINKAGE)</div>
	<table>
		<tr><td width="25%" class="b">Mandatory PDP Required?</td><td>
			<span class="chk">{{ box(doc.get("custom_pdp_required") == "Yes") }} Yes</span>
			<span class="chk">{{ box(doc.get("custom_pdp_required") == "No") }} No</span>
		</td></tr>
	</table>

	<div class="section">SECTION VI : COMMENTS</div>
	<table>
		<tr><td><b>APPRAISEE COMMENTS</b><div class="fill">{{ doc.get("custom_appraisee_comments") or "" }}</div></td></tr>
		<tr><td><b>APPRAISER COMMENTS</b><div class="fill">{{ doc.get("custom_appraiser_comments") or doc.remarks or "" }}</div></td></tr>
	</table>

	<div class="section">SECTION VII : APPROVAL</div>
	<table>
		<tr><th width="20%"></th><th width="30%">NAME</th><th width="30%">SIGNATURE</th><th width="20%">DATE</th></tr>
		<tr><td class="b">APPRAISEE</td><td>{{ doc.employee_name or "" }}</td>
			<td class="sig">{% if doc.custom_employee_signature %}<img src="{{ doc.custom_employee_signature }}">{% endif %}</td>
			<td>{{ frappe.format(doc.custom_employee_signed_on, {"fieldtype": "Datetime"}) if doc.custom_employee_signed_on else "" }}</td></tr>
		<tr><td class="b">APPRAISER</td><td>{{ doc.custom_appraiser_name or "" }}</td>
			<td class="sig">{% if doc.custom_appraiser_signature %}<img src="{{ doc.custom_appraiser_signature }}">{% endif %}</td>
			<td>{{ frappe.format(doc.custom_appraiser_signed_on, {"fieldtype": "Datetime"}) if doc.custom_appraiser_signed_on else "" }}</td></tr>
		<tr><td class="b">LINE MANAGER</td><td>{{ doc.custom_line_manager_name or "" }}</td>
			<td class="sig">{% if doc.custom_line_manager_signature %}<img src="{{ doc.custom_line_manager_signature }}">{% endif %}</td>
			<td>{{ frappe.format(doc.custom_line_manager_signed_on, {"fieldtype": "Datetime"}) if doc.custom_line_manager_signed_on else "" }}</td></tr>
	</table>

	<div class="section">IX : GM REVIEW &amp; APPROVAL</div>
	<table>
		<tr><th width="35%">Item</th><th>GM Comments</th></tr>
		<tr><td class="b">Overall Performance Assessment</td><td class="fill">{{ doc.get("custom_gm_overall_assessment") or "" }}</td></tr>
		<tr><td class="b">Alignment with Numero Uno Values &amp; Culture</td><td class="fill">{{ doc.get("custom_gm_values_alignment") or "" }}</td></tr>
	</table>
	<table>
		<tr><th colspan="2">GM Decision &amp; Direction</th></tr>
		<tr><td width="35%" class="b">Salary Review Recommendation</td><td>
			{% for o in ["Yes", "No", "As per Policy"] %}<span class="chk">{{ box(doc.get("custom_gm_salary_review") == o) }} {{ o }}</span>{% endfor %}</td></tr>
		<tr><td class="b">Bonus / Incentive / Gift</td><td>
			{% for o in ["Yes", "No", "As per Policy"] %}<span class="chk">{{ box(doc.get("custom_gm_bonus") == o) }} {{ o }}</span>{% endfor %}</td></tr>
		<tr><td class="b">Promotion / Role Expansion</td><td>
			{% for o in ["Yes", "No", "Future Consideration"] %}<span class="chk">{{ box(doc.get("custom_gm_promotion") == o) }} {{ o }}</span>{% endfor %}</td></tr>
		<tr><td class="b">PDP Approved</td><td>
			{% for o in ["Yes", "Revise", "Not Required"] %}<span class="chk">{{ box(doc.get("custom_gm_pdp_approved") == o) }} {{ o }}</span>{% endfor %}</td></tr>
		<tr><td class="b">Special Notes / Directives</td><td class="fill">{{ doc.get("custom_gm_notes") or "" }}</td></tr>
	</table>
	<table>
		<tr><th colspan="3">GM Approval</th></tr>
		<tr><th width="35%">Name</th><th width="40%">Signature</th><th>Date</th></tr>
		<tr><td>{{ doc.get("custom_gm_name") or "" }}</td>
			<td class="sig">{% if doc.get("custom_gm_signature") %}<img src="{{ doc.custom_gm_signature }}">{% endif %}</td>
			<td>{{ frappe.format(doc.custom_gm_signed_on, {"fieldtype": "Datetime"}) if doc.get("custom_gm_signed_on") else "" }}</td></tr>
	</table>

	<div class="foot">{{ cfg.form_ref }}</div>
</div>
"""
	return head + body


def _band_label(lower, upper) -> str:
	if lower is None:
		return f"&lt;{upper}"
	if upper is None:
		return f"{lower}+"
	return f"{lower}-{upper}"


def create_print_format():
	if frappe.db.exists("Print Format", PRINT_FORMAT_NAME):
		doc = frappe.get_doc("Print Format", PRINT_FORMAT_NAME)
	else:
		doc = frappe.new_doc("Print Format")
		doc.name = PRINT_FORMAT_NAME

	doc.doc_type = "Appraisal"
	doc.standard = "No"
	doc.custom_format = 1
	doc.print_format_type = "Jinja"
	doc.disabled = 0
	doc.html = get_print_format_html()
	doc.save(ignore_permissions=True)

	frappe.make_property_setter(
		{
			"doctype": "Appraisal",
			"doctype_or_field": "DocType",
			"property": "default_print_format",
			"value": PRINT_FORMAT_NAME,
			"property_type": "Data",
		},
		is_system_generated=False,
	)


def create_appraisal_cycle(year: int | None = None):
	year = int(year or getdate(today()).year)
	cycle_name = f"NUTC Appraisal {year}"

	if frappe.db.exists("Appraisal Cycle", cycle_name):
		doc = frappe.get_doc("Appraisal Cycle", cycle_name)
	else:
		doc = frappe.new_doc("Appraisal Cycle")
		doc.cycle_name = cycle_name

	doc.company = COMPANY
	doc.start_date = f"{year}-01-01"
	doc.end_date = f"{year}-12-31"
	doc.kra_evaluation_method = "Manual Rating"
	doc.calculate_final_score_based_on_formula = 1
	# Final score = appraiser's weighted competency score only (as per the paper form)
	doc.final_score_formula = "goal_score"
	doc.description = (
		f"Annual performance appraisal cycle for {year} - forms F07.1 / F07.2 / F07.3 (Rev. 01 - 2026). "
		"Appraisers rate each competency from 0 up to its weightage; the total is out of 100."
	)
	doc.save(ignore_permissions=True)
	return doc.name


def setup(year: int | None = None):
	create_kras()
	create_feedback_criteria()
	templates = create_appraisal_templates()
	designations = assign_template_to_designations()
	create_custom_fields_for_form()
	create_client_script()
	create_print_format()
	cycle = create_appraisal_cycle(year)
	backfilled = assign_managers_as_appraisers(cycle)
	migrated = migrate_appraisals_to_2026_forms(cycle)

	frappe.db.commit()
	frappe.clear_cache()

	print(f"Appraisal Templates: {templates}")
	print(f"Appraisal Cycle: {cycle}")
	print(f"Print Format: {PRINT_FORMAT_NAME}")
	print(f"Designations assigned: {designations}")
	print(f"Managers set as appraisers on: {backfilled} appraisals")
	print(f"Draft appraisals moved to 2026 forms: {migrated}")
