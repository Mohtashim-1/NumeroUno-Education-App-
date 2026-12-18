app_name = "numerouno"
app_title = "Numerouno"
app_publisher = "mohtashim"
app_description = "Customization in Frappe Education Module"
app_email = "shoaibmohtashim973@gmail.com"
app_license = "mit"
# required_apps = []


website_route_rules = [
    {"from_route": "/assessment-result1", "to_route": "numerouno/assessment_result1"},
    {"from_route": "/quiz", "to_route": "numerouno/quiz_index"},
    {"from_route": "/quiz-attempt", "to_route": "numerouno/quiz_attempt"},
    # Endpoint must match www/<path>.html — not www/numerouno/<path>.html
    {"from_route": "/public-forms", "to_route": "public_portal_forms"},
    {"from_route": "/customer-portal", "to_route": "customer-portal"},
    {"from_route": "/customer-code", "to_route": "customer-code"},
    {"from_route": "/training-schedule", "to_route": "training-schedule"},
    {"from_route": "/book-training", "to_route": "book-training"},
    {"from_route": "/supplier-invoice-portal", "to_route": "supplier-invoice-portal"},
    {"from_route": "/supplier-registration", "to_route": "supplier-registration"},
    {"from_route": "/guest-training", "to_route": "training-guest-intake"},
]

# Website pages accessible to guests
website_pages = [
    {"page_name": "quiz_attempt", "module": "Numerouno"}
]

# Website context
website_context = {
    "quiz_attempt": "numerouno.numerouno.page.quiz_attempt.quiz_attempt.get_context"
}

portal_menu_items = [
    {
        "title": "Assessment Results",
        "route": "/assessment-result1",
        "reference_doctype": "Assessment Result",
        "role": "Student"
    }
]




# Includes in <head>
# ------------------

# include js, css files in header of desk.html
app_include_js = "/assets/numerouno/js/lv_practical_assessment_cache_bust.js?v=cac-cancel"

# include js, css files in header of web template
# web_include_css = "/assets/numerouno/css/numerouno.css"
# web_include_js = "/assets/numerouno/js/CustomLessonContent.vue"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "numerouno/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
doctype_js = {
    "Student" : "public/js/student.js",
    "Student Group" : "public/js/student_group.js",
    "Student Attendance" : "public/js/student_attendance.js",
    "Student Card" : "public/js/student_card.js",
    "Sales Invoice" : "public/js/sales_invoice.js",
    "Payment Entry": "public/js/payment_entry.js",
    "Quotation" : "public/js/quotation.js",
    "Quiz Activity" : "public/js/quiz_activity.js",
    "Assessment Result" : "public/js/assesment_result.js",
    "Supplier": "public/js/supplier.js",
    }
doctype_list_js = {
    "Sales Invoice Tracking": "public/js/sales_invoice_tracking_list.js",
    "Assessment Result": "public/js/assessment_result_list.js",
    "Safety Briefing": "public/js/safety_briefing_list.js",
    "Assessor Checklist": "public/js/assessor_checklist_list.js",
    "Sales Invoice": "public/js/sales_invoice_list.js",
    "HABC2 Examination Declaration": "public/js/habc2_examination_declaration_list.js",
    "HABC1 Assessment Pack": "public/js/habc1_assessment_pack_list.js",
}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "numerouno/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
jinja = {
	"filters": "numerouno.numerouno.utils.jinja_filters",
	"methods": [
		"numerouno.numerouno.api.certificate_verification.get_public_verification_url",
		"numerouno.numerouno.utils.jinja_filters",
	],
}

# Installation
# ------------

# before_install = "numerouno.install.before_install"
# after_install = "numerouno.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "numerouno.uninstall.before_uninstall"
# after_uninstall = "numerouno.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "numerouno.utils.before_app_install"
# after_app_install = "numerouno.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "numerouno.utils.before_app_uninstall"
# after_app_uninstall = "numerouno.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "numerouno.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

permission_query_conditions = {
    "Instructor": "numerouno.numerouno.permissions.get_instructor_permission_query_conditions",
    "Overtime Request": "numerouno.numerouno.doctype.overtime_request.overtime_request.get_permission_query_conditions",
    "Attendance Staff": "numerouno.numerouno.permissions.get_attendance_staff_permission_query_conditions",
}

has_permission = {
    "Instructor": "numerouno.numerouno.permissions.has_instructor_permission",
    "Overtime Request": "numerouno.numerouno.doctype.overtime_request.overtime_request.has_permission",
    "Attendance Staff": "numerouno.numerouno.permissions.has_attendance_staff_permission",
    "Assessment Result": "numerouno.numerouno.permissions.has_assessment_result_permission",
}

# DocType Class
# ---------------
# Override standard doctype classes

override_doctype_class = {
    "Student Attendance": "numerouno.numerouno.doctype.student_attendance.student_attendance.StudentAttendance",
    "Email Template": "numerouno.numerouno.overrides.email_template.NumerounoEmailTemplate",
    "Payment Request": "numerouno.numerouno.overrides.payment_request.PaymentRequest",
}

# Document Events
# ---------------
# Hook on document methods and events

doc_events = {
    "Asset": {
        "validate": "numerouno.numerouno.asset_document_archive.archive_changed_asset_documents",
        "before_update_after_submit": "numerouno.numerouno.asset_document_archive.archive_changed_asset_documents",
    },
    "Asset Maintenance": {
        "on_update": "numerouno.numerouno.asset_management.sync_asset_maintenance_log_custom_fields"
    },
    "Asset Maintenance Log": {
        "on_submit": "numerouno.numerouno.asset_management.update_asset_performance_from_log"
    },
    "Customer": {
        "before_insert": "numerouno.numerouno.customer_code_setup.assign_customer_code",
        "validate": "numerouno.numerouno.customer_code_setup.assign_customer_code",
        "on_update": "numerouno.numerouno.customer_portal_setup.on_customer_update",
        "after_insert": "numerouno.numerouno.customer_portal_setup.on_customer_update",
    },
	"Student Group": {
		"before_save": "numerouno.numerouno.doctype.student_group.student_group.create_academic_term",
        "validate": ["numerouno.numerouno.doctype.student_group.student_group.validate_course_location",
                     "numerouno.numerouno.doctype.student_group.student_group.sync_children",
                    # "numerouno.numerouno.doctype.student_group.student_group.create_sales_order_for_purchase_order",
                    # "numerouno.numerouno.doctype.student_group.student_group.create_sales_order_for_advance_payment",
                    # "numerouno.numerouno.doctype.student_group.student_group.create_sales_invoice_for_cash_payment"
                    ],
        "after_save": "numerouno.numerouno.doctype.student_group.student_group.check_and_send_unpaid_notifications",
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_student_group_creation",
        # Sales Orders must run after the Student Group is written. validate is too early
        # (SO link validation fails because the group does not exist in DB yet).
        "on_update": [
            "numerouno.numerouno.notifications.event_handlers.handle_student_group_instructor_update",
            "numerouno.numerouno.doctype.student_group.student_group.create_sales_order_from_student_group",
        ],
	},
    "Course Evaluation": {
        "after_insert": "numerouno.numerouno.doctype.course_evaluation.course_evaluation.auto_submit_course_evaluation_after_web_form",
        "on_update": "numerouno.numerouno.doctype.course_evaluation.course_evaluation.auto_submit_course_evaluation_after_web_form",
    },
    "Student": {
        "validate": "numerouno.numerouno.doctype.student.student.validate_student_contact_type",
        "on_update": [
            "numerouno.numerouno.doctype.student.student.send_email_notification_to_accountant",
            "numerouno.numerouno.doctype.student.student.send_welcome_email_to_student"
        ],
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_student_welcome"
    },
    "Sales Order": {
        "on_update": "numerouno.numerouno.notifications.event_handlers.handle_missing_po",
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_sales_order_creation"
    },
    "Sales Invoice": {
        "on_submit": [
            "numerouno.numerouno.utils.student_invoice_sync.sync_student_group_student_from_sales_invoice",
            "numerouno.numerouno.customer_portal_setup.on_sales_invoice_submit",
        ],
        "on_cancel": "numerouno.numerouno.utils.student_invoice_sync.clear_student_group_student_on_invoice_cancel",
    },
    "Payment Entry": {
        "before_insert": "numerouno.numerouno.doctype.portal_payment_request.portal_payment_request.set_stripe_mode_of_payment_on_payment_entry",
        "before_validate": "numerouno.numerouno.doctype.portal_payment_request.portal_payment_request.set_stripe_mode_of_payment_on_payment_entry",
        "on_cancel": "numerouno.numerouno.doctype.portal_payment_request.portal_payment_request.sync_portal_payment_request_on_payment_entry_cancel",
    },
    "Quotation": {
        "before_cancel": "numerouno.numerouno.utils.quotation_workflow.require_cancellation_reason",
        "on_cancel": "numerouno.numerouno.utils.quotation_workflow.sync_workflow_state_on_cancel",
    },
    "Assessment Result": {
        "validate": [
            "numerouno.numerouno.utils.assessment_result_validation.validate_assessment_eligibility",
            "numerouno.numerouno.doctype.assessment_result.assessment_result.ensure_certificate_validity_date",
        ],
        "before_save": "numerouno.numerouno.permissions.assert_assessment_result_not_customer_write",
        "before_update_after_submit": "numerouno.numerouno.permissions.assert_assessment_result_not_customer_write",
        "before_submit": "numerouno.numerouno.permissions.assert_assessment_result_not_customer_write",
        "before_cancel": "numerouno.numerouno.permissions.assert_assessment_result_not_customer_write",
        "before_print": "numerouno.numerouno.utils.trainer_confirmation.assert_trainer_confirmed_for_certificate",
        "on_update": "numerouno.numerouno.notifications.event_handlers.handle_assessment_pending",
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_assessment_creation",
        "on_submit": "numerouno.numerouno.unified_assessment_system.trigger_assessment_result_events",
    },
    "Student Attendance": {
        "on_submit": "numerouno.numerouno.doctype.student_attendance.student_attendance.validate_signature_before_submit",
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_student_absence",
        "on_update": "numerouno.numerouno.notifications.event_handlers.handle_attendance_eligibility"
    },
    "Instructor Assignment": {
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_instructor_assignment"
    },
    "Cash Assignment": {
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_cash_assignment"
    },
    "Course Schedule": {
        "after_insert": "numerouno.numerouno.notifications.event_handlers.handle_course_schedule_creation"
    },
    "LMS Quiz Submission": {
        "validate": "numerouno.numerouno.doctype.lms_quiz_submission.lms_quiz_submission.on_submit"
    },
    "Employee": {
        "after_insert": "numerouno.numerouno.doctype.attendance_staff.attendance_staff.sync_attendance_staff_from_employee",
        "on_update": "numerouno.numerouno.doctype.attendance_staff.attendance_staff.sync_attendance_staff_from_employee",
    },
    "User": {
        "after_insert": [
            "numerouno.numerouno.doctype.student.student.send_lms_welcome_email_to_user",
            "numerouno.numerouno.utils.user_roles.assign_vehicle_user_role",
        ],
        "on_update": "numerouno.numerouno.doctype.attendance_staff.attendance_staff.sync_attendance_staff_from_user",
    },
    "Quiz Activity": {
        "validate": "numerouno.numerouno.doctype.quiz_activity.quiz_activity_validation.validate_quiz_activity_eligibility",
        "after_insert": "numerouno.numerouno.doctype.quiz_activity.quiz_activity.auto_create_assessment_documents",
    }
}

# Scheduled Tasks
# ---------------

scheduler_events = {
	"daily": [
		"numerouno.numerouno.doctype.student_group.student_group.send_daily_unpaid_notifications",
		"numerouno.numerouno.asset_management.send_asset_maintenance_reminders",
		"numerouno.numerouno.hr.leave_accrual.accrue_nutc_annual_leave_daily",
		"numerouno.numerouno.regular_course_schedule.ensure_regular_schedules_daily",
	]
}

# Testing
# -------

# before_tests = "numerouno.install.before_tests"

# Overriding Methods
# ------------------------------
#
override_whitelisted_methods = {
	"frappe.handler.upload_file": "numerouno.numerouno.utils.upload_sanitize.upload_file",
}
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "numerouno.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# Portal Payment Request must not be cancelled before its Payment Entry —
# PE cancel syncs/cancels the linked PPR afterwards.
auto_cancel_exempted_doctypes = ["Portal Payment Request"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["numerouno.utils.before_request"]
# after_request = ["numerouno.utils.after_request"]

# Job Events
# ----------
# before_job = ["numerouno.utils.before_job"]
# after_job = ["numerouno.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"numerouno.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

after_migrate = [
    "numerouno.numerouno.customer_portal_setup.after_migrate",
    "numerouno.numerouno.food_required_setup.after_migrate",
    "numerouno.numerouno.trainer_confirmation_setup.after_migrate",
    "numerouno.numerouno.training_schedule_setup.after_migrate",
    "numerouno.numerouno.habc2_setup.after_migrate",
    "numerouno.numerouno.habc1_setup.after_migrate",
    "numerouno.numerouno.habc_workspace.after_migrate",
    "numerouno.numerouno.course_form_flags_setup.after_migrate",
    "numerouno.numerouno.regular_course_schedule_setup.after_migrate",
    "numerouno.numerouno.sales_invoice_nutc_po_setup.after_migrate",
    "numerouno.numerouno.sales_invoice_tracking_setup.after_migrate",
    "numerouno.numerouno.supplier_compliance_setup.after_migrate",
]
