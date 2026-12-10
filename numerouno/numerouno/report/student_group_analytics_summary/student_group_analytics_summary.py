# Copyright (c) 2026, mohtashim and contributors
# For license information, please see license.txt

from numerouno.numerouno.report.student_group_analytics.student_group_analytics import execute as _execute


def execute(filters=None):
	return _execute(filters, include_invoice=False)
