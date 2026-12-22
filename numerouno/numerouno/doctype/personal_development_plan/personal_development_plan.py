# Copyright (c) 2026, NumeroUNO and contributors
# License: MIT

"""Personal Development Plan (NUTC-P22-F17).

Employees, line managers and HR maintain this through the Performance Appraisal
Portal page. Status follows the signatures: Draft -> In Progress -> Completed.
"""

import frappe
from frappe.model.document import Document


class PersonalDevelopmentPlan(Document):
	def validate(self):
		self.set_status()
		if self.employee and not self.line_manager:
			self.line_manager = frappe.db.get_value("Employee", self.employee, "reports_to")
		if self.line_manager:
			self.line_manager_name = frappe.db.get_value("Employee", self.line_manager, "employee_name")

	def set_status(self):
		signed = [
			bool(self.employee_signature),
			bool(self.line_manager_signature),
			bool(self.hr_signature),
		]
		if all(signed):
			self.status = "Completed"
		elif any(signed):
			self.status = "In Progress"
		else:
			self.status = "Draft"
