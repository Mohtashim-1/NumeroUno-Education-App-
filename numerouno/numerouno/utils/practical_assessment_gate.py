"""Gate Assessment Result creation when Course requires Practical Assesment.

From 2026-11-23: courses with ``custom_required_practical_assesment`` must not
auto-create Assessment Result until a Practical Assesment exists for the
student/group, or an instructor explicitly confirms creation.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import cint, get_datetime, now_datetime

# Align with trainer confirmation "from today" — do not retroactively block older flows.
PRACTICAL_GATE_POLICY_START = "2026-11-23"

COURSE_FLAG = "custom_required_practical_assesment"
PRACTICAL_DOCTYPE = "Practical Assesment"


def get_practical_gate_policy_start():
	return get_datetime(f"{PRACTICAL_GATE_POLICY_START} 00:00:00")


def is_practical_gate_active() -> bool:
	"""Gate applies from policy start date onward."""
	return now_datetime() >= get_practical_gate_policy_start()


def get_course_from_student_group(student_group: str | None) -> str | None:
	if not student_group:
		return None
	return frappe.db.get_value("Student Group", student_group, "course")


def course_requires_practical_assessment(course: str | None) -> bool:
	if not course:
		return False
	if not frappe.get_meta("Course").has_field(COURSE_FLAG):
		return False
	return bool(cint(frappe.db.get_value("Course", course, COURSE_FLAG)))


def has_practical_assessment(student: str, student_group: str | None) -> bool:
	"""True when a Practical Assesment exists (draft or submitted) for student+group."""
	if not student or not student_group:
		return False
	if not frappe.db.exists("DocType", PRACTICAL_DOCTYPE):
		return False
	return bool(
		frappe.db.exists(
			PRACTICAL_DOCTYPE,
			{
				"student": student,
				"student_group": student_group,
				"docstatus": ["<", 2],
			},
		)
	)


def can_instructor_confirm_create(user=None) -> bool:
	user = user or frappe.session.user
	if user == "Administrator":
		return True
	roles = set(frappe.get_roles(user))
	return bool(
		roles.intersection(
			{
				"System Manager",
				"Instructor",
				"Education Manager",
				"Academics User",
				"Certification",
			}
		)
	)


def check_assessment_result_creation_allowed(
	student: str,
	student_group: str | None,
	*,
	instructor_confirmed_create: int | bool = 0,
	course: str | None = None,
) -> dict:
	"""Return ``{allowed, reason, requires_practical, course}``.

	Allowed when:
	- practical gate inactive, or course does not require practical, or
	- Practical Assesment already exists, or
	- instructor explicitly confirmed create (authorized role).
	"""
	course = course or get_course_from_student_group(student_group)
	requires = course_requires_practical_assessment(course)

	result = {
		"allowed": True,
		"reason": "",
		"requires_practical": requires,
		"course": course,
		"has_practical": False,
		"instructor_override": False,
	}

	if not is_practical_gate_active() or not requires:
		return result

	result["has_practical"] = has_practical_assessment(student, student_group)
	if result["has_practical"]:
		return result

	if cint(instructor_confirmed_create) and can_instructor_confirm_create():
		result["instructor_override"] = True
		return result

	result["allowed"] = False
	result["reason"] = _(
		"Assessment Result cannot be created yet for course {0}: "
		"Practical Assesment is required, or an instructor must confirm creation "
		"from the Instructor Portal / ERP."
	).format(course or _("(unknown)"))
	return result


def assert_assessment_result_creation_allowed(
	student: str,
	student_group: str | None,
	*,
	instructor_confirmed_create: int | bool = 0,
	course: str | None = None,
	throw: bool = True,
) -> dict:
	check = check_assessment_result_creation_allowed(
		student,
		student_group,
		instructor_confirmed_create=instructor_confirmed_create,
		course=course,
	)
	if check.get("allowed"):
		return check
	if throw:
		frappe.throw(check.get("reason") or _("Practical Assesment required"), title=_("Practical Assesment Required"))
	return check


def add_instructor_create_comment(reference_doctype: str, reference_name: str, message: str | None = None):
	"""Add a timeline Comment when instructor confirms AR creation / certificate."""
	try:
		from frappe.desk.form.utils import add_comment

		content = message or _(
			"Instructor confirmed to create Assessment Result / release certificate. "
			"Confirmed by {0} on {1}."
		).format(frappe.session.user, now_datetime())
		add_comment(
			reference_doctype=reference_doctype,
			reference_name=reference_name,
			content=content,
			comment_email=frappe.session.user or "system",
			comment_by=frappe.session.user or "system",
		)
	except Exception:
		frappe.logger().warning(
			f"[PRACTICAL GATE] Failed to add comment on {reference_doctype} {reference_name}"
		)
