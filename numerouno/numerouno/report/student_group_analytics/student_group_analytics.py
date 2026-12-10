# Copyright (c) 2026, mohtashim and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.desk.query_report import get_filtered_data

from numerouno.numerouno.utils.student_invoice_sync import (
	INVOICE_NO_SQL,
	INVOICE_STATUS_SQL,
	SUBMITTED_INVOICE_JOIN_SQL,
)


INVOICE_COLUMNS = ("invoice_status", "invoice_no", "customer_lpo")
HIDDEN_COLUMNS = INVOICE_COLUMNS + ("course_creation_date",)


def execute(filters=None, include_invoice=True):
	filters = filters or {}
	columns = get_columns(include_invoice)
	data = get_data(filters, include_invoice)
	visible_rows = get_filtered_data("Student Group", columns, data, frappe.session.user)
	visible_candidates = {(row["attendance"], row["student"]) for row in visible_rows}
	passed, failed = get_grade_counts(filters, visible_candidates)
	for row in data:
		row.pop("student")
	labels = [_("Pass"), _("Fail"), _("Total")]
	counts = [passed, failed, passed + failed]
	chart = {
		"title": _("Graded Exam Analysis"),
		"type": "bar",
		"data": {"labels": labels, "datasets": [{"name": _("Candidate Grading"), "values": counts}]},
	}
	summary = [
		{"label": label, "value": count, "datatype": "Int", "indicator": indicator}
		for label, count, indicator in zip(labels, counts, ("Green", "Red", "Blue"))
	]
	return columns, data, None, chart, summary


def get_columns(include_invoice=True):
	columns = get_all_columns()
	if include_invoice:
		return columns
	return [col for col in columns if col["fieldname"] not in HIDDEN_COLUMNS]


def get_all_columns():
	return [
		{
			"fieldname": "attendance",
			"label": _("Attendence Ref No"),
			"fieldtype": "Link",
			"options": "Student Group",
			"width": 150,
		},
		{
			"fieldname": "customer",
			"label": _("Customer Name"),
			"fieldtype": "Link",
			"options": "Customer",
			"width": 200,
		},
		{
			"fieldname": "sales_person",
			"label": _("Sales Person"),
			"fieldtype": "Link",
			"options": "Sales Person",
			"width": 150,
		},
		{
			"fieldname": "course_name",
			"label": _("Course Name"),
			"fieldtype": "Link",
			"options": "Course",
			"width": 150,
		},
		{
			"fieldname": "course_location",
			"label": _("Course Location"),
			"fieldtype": "Data",
			"width": 150,
		},
		{
			"fieldname": "course_creation_date",
			"label": _("Course Creation Date"),
			"fieldtype": "Date",
			"width": 150,
		},
		{
			"fieldname": "instructor_name",
			"label": _("Name of Instructor"),
			"fieldtype": "Data",
			"width": 180,
		},
		{
			"fieldname": "student_name",
			"label": _("Student Name"),
			"fieldtype": "Link",
			"options": "Student",
			"width": 150,
		},
		{
			"fieldname": "from_date",
			"label": _("Course Date"),
			"fieldtype": "Date",
			"width": 150,
		},
		{
			"fieldname": "invoice_status",
			"label": _("Invoice Status"),
			"fieldtype": "Data",
			"width": 150,
		},
		{
			"fieldname": "invoice_no",
			"label": _("Invoice No"),
			"fieldtype": "Link",
			"options": "Sales Invoice",
			"width": 150,
		},
		{
			"fieldname": "customer_lpo",
			"label": _("Customer LPO"),
			"fieldtype": "Data",
			"width": 150,
		},
	]


def get_scope(filters):
	conditions = ["sgs.student_group != ''"]
	values = {}

	if filters.get("student_group"):
		conditions.append("sgs.student_group = %(student_group)s")
		values["student_group"] = filters.get("student_group")

	if filters.get("customer"):
		conditions.append("sgs.customer_name = %(customer)s")
		values["customer"] = filters.get("customer")

	if filters.get("from_date") and filters.get("to_date"):
		conditions.append("sg.from_date BETWEEN %(from_date)s AND %(to_date)s")
		values["from_date"] = filters.get("from_date")
		values["to_date"] = filters.get("to_date")

	return " AND ".join(conditions), values


def get_grade_counts(filters, visible_candidates):
	if not visible_candidates:
		return 0, 0

	where_clause, values = get_scope(filters)
	results = frappe.db.sql(
		f"""
		SELECT
			ar.student_group,
			ar.student,
			COUNT(CASE WHEN ar.grade = 'PASS' THEN 1 END),
			COUNT(CASE WHEN ar.grade = 'FAIL' THEN 1 END)
		FROM `tabAssessment Result` AS ar
		WHERE ar.docstatus = 1
			AND ar.grade IN ('PASS', 'FAIL')
			AND EXISTS (
				SELECT 1
				FROM `tabStudent Group Student` AS sgs
				LEFT JOIN `tabStudent Group` AS sg ON sg.name = sgs.student_group
				WHERE sgs.student_group = ar.student_group
					AND sgs.student = ar.student
					AND {where_clause}
			)
		GROUP BY ar.student_group, ar.student
		""",
		values,
	)
	passed = failed = 0
	for group, student, pass_count, fail_count in results:
		if (group, student) in visible_candidates:
			passed += pass_count
			failed += fail_count
	return passed, failed


def get_data(filters, include_invoice=True):
	where_clause, values = get_scope(filters)
	invoice_select = (
		f""",
			{INVOICE_NO_SQL} AS invoice_no,
			sgs.customer_purchase_order AS customer_lpo,
			{INVOICE_STATUS_SQL} AS invoice_status"""
		if include_invoice
		else ""
	)
	invoice_join = SUBMITTED_INVOICE_JOIN_SQL if include_invoice else ""
	creation_select = (
		"DATE(sg.creation) AS course_creation_date,\n\t\t\t" if include_invoice else ""
	)

	return frappe.db.sql(
		f"""
		SELECT
			sgs.student_group AS attendance,
			sgs.customer_name AS customer,
			sgs.sales_person AS sales_person,
			sgs.course_name AS course_name,
			COALESCE(
				NULLIF(TRIM(sg.custom_course_location_name), ''),
				NULLIF(TRIM(sg.custom_course_location), ''),
				NULLIF(TRIM(sg.custom_coarse_location), '')
			) AS course_location,
			{creation_select}GROUP_CONCAT(DISTINCT sgi.instructor_name ORDER BY sgi.idx SEPARATOR ', ') AS instructor_name,
			sgs.student AS student,
			sgs.student_name AS student_name,
			sg.from_date AS from_date{invoice_select}
		FROM `tabStudent Group Student` AS sgs
		{invoice_join}
		LEFT JOIN `tabStudent Group` AS sg
			ON sg.name = sgs.student_group
		LEFT JOIN `tabStudent Group Instructor` AS sgi
			ON sgi.parent = sgs.student_group
			AND sgi.parenttype = 'Student Group'
			AND sgi.parentfield = 'instructors'
		WHERE {where_clause}
		GROUP BY sgs.name
		ORDER BY sg.from_date DESC, sgs.student_group DESC
		""",
		values,
		as_dict=True,
	)
