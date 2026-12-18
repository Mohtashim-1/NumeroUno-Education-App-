frappe.ui.form.on('Student Group', {
    custom_food_required: function(frm) {
        apply_food_required_to_students(frm);
        if (frm.doc.custom_food_required === 'Yes' && !flt(frm.doc.custom_food_rate)) {
            frappe.call({
                method: 'numerouno.numerouno.utils.food_invoice.get_default_food_rate',
                callback: function(r) {
                    if (flt(r.message)) {
                        frm.set_value('custom_food_rate', r.message);
                    }
                }
            });
        }
    },
    course: function(frm) {
        fill_max_strength_from_course(frm);
    },
    refresh: function(frm) {
        fill_empty_customer_po_from_student(frm);
        setTimeout(function() {
            show_customer_po_on_students(frm);
        }, 0);

        frm.add_custom_button(__('Create Coarse Schedule'), () => {
            show_coarse_dialog(frm);
        }, __('Actions'));

        // create Assessment Plan

        frm.add_custom_button(__('Create Assessment Plan'), () => {
            show_assessment_dialog(frm);
        }, __('Actions'));


        frm.add_custom_button(__('Create Assessment Results (Bulk)'), () => {
            show_bulk_assessment_result_dialog(frm);
        }, __('Actions'));

        add_bulk_pass_fail_result_button(frm);

        frm.add_custom_button(__('Create Sales Order'), () => {
            create_sales_order(frm);
        }, __('Actions'));

        frm.add_custom_button(__('Create Sales Orders (Multi)'), () => {
            create_sales_orders_multi(frm);
        }, __('Actions'));

        frm.add_custom_button(__('Create Sales Invoice'), () => {
            create_sales_invoice(frm);
        }, __('Actions'));
        
        // Remove all filters from student field in child table
        frm.set_query('student', 'students', function(doc, cdt, cdn) {
            // Return empty filters to remove all restrictions
            return {};
        });
    },
    students_add: function(frm, cdt, cdn) {
        if (frm.doc.custom_food_required) {
            frappe.model.set_value(cdt, cdn, 'custom_food_required', frm.doc.custom_food_required);
        }
    }
});

// Auto-populate student_applicant when student is selected
frappe.ui.form.on('Student Group Student', {
    student: function(frm, cdt, cdn) {
        let row = locals[cdt][cdn];
        if (row.student) {
            frappe.db.get_value('Student', row.student, ['student_applicant', 'custom_customer_purchase_order'], function(r) {
                if (r && r.student_applicant) {
                    frappe.model.set_value(cdt, cdn, 'student_applicant', r.student_applicant);
                }
                if (r && r.custom_customer_purchase_order && !row.customer_purchase_order) {
                    frappe.model.set_value(cdt, cdn, 'customer_purchase_order', r.custom_customer_purchase_order);
                }
            });
        }
    },
    students_add: function(frm, cdt, cdn) {
        if (frm.doc.custom_food_required) {
            frappe.model.set_value(cdt, cdn, 'custom_food_required', frm.doc.custom_food_required);
        }
    }
});

function show_customer_po_on_students(frm) {
    const grid = frm.fields_dict.students && frm.fields_dict.students.grid;
    if (!grid) {
        return;
    }

    const apply = function(df) {
        if (!df) {
            return;
        }
        df.label = __('Customer PO');
        df.read_only = 0;
        df.hidden = 0;
        df.in_list_view = 1;
        df.fetch_if_empty = 1;
        df.columns = 2;
    };

    apply(frappe.meta.get_docfield('Student Group Student', 'customer_purchase_order', frm.doc.name));
    apply(grid.fields_map && grid.fields_map.customer_purchase_order);
    (grid.docfields || []).forEach(function(df) {
        if (df.fieldname === 'customer_purchase_order') {
            apply(df);
        }
    });

    const grid_view = frappe.get_user_settings(frm.doctype, 'GridView') || {};
    const saved_columns = grid_view['Student Group Student'];
    if (saved_columns && saved_columns.length) {
        const already_shown = saved_columns.some(function(col) {
            return col.fieldname === 'customer_purchase_order';
        });
        if (!already_shown) {
            const customer_idx = saved_columns.findIndex(function(col) {
                return col.fieldname === 'customer_name';
            });
            const insert_at = customer_idx >= 0 ? customer_idx + 1 : saved_columns.length;
            saved_columns.splice(insert_at, 0, { fieldname: 'customer_purchase_order', columns: 2 });
        }
    }

    if (grid.grid_rows && grid.grid_rows.length) {
        try {
            grid.update_docfield_property('customer_purchase_order', 'read_only', 0);
            grid.update_docfield_property('customer_purchase_order', 'hidden', 0);
            grid.update_docfield_property('customer_purchase_order', 'in_list_view', 1);
            grid.update_docfield_property('customer_purchase_order', 'label', __('Customer PO'));
        } catch (e) {
            console.warn(e);
        }
    }

    grid.setup_visible_columns();
    grid.refresh();
}

function fill_empty_customer_po_from_student(frm) {
    (frm.doc.students || []).forEach(function(row) {
        if (!row.student || row.customer_purchase_order) {
            return;
        }
        frappe.db.get_value('Student', row.student, 'custom_customer_purchase_order', function(r) {
            const po = r && r.custom_customer_purchase_order;
            if (po && !row.customer_purchase_order) {
                frappe.model.set_value(row.doctype, row.name, 'customer_purchase_order', po);
            }
        });
    });
}

function fill_max_strength_from_course(frm) {
    if (!frm.doc.course || cint(frm.doc.max_strength)) {
        return;
    }
    frappe.db.get_value('Course', frm.doc.course, 'custom_max_strength', function(r) {
        if (r && cint(r.custom_max_strength)) {
            frm.set_value('max_strength', cint(r.custom_max_strength));
        }
    });
}

function apply_food_required_to_students(frm) {
    (frm.doc.students || []).forEach(function(row) {
        frappe.model.set_value(row.doctype, row.name, 'custom_food_required', frm.doc.custom_food_required || '');
    });
}

function show_coarse_dialog(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('Create Student Schedule'),
        fields: [
            {
                label: __('From Time'),
                fieldname: 'from_time',
                fieldtype: 'Time',
                reqd: 1,
            },
            {
                label: __('To Time'),
                fieldname: 'to_time',
                fieldtype: 'Time',
                reqd: 1,
            }
        ],
        primary_action_label: __('Create'),
        primary_action(values) {
            if (!values) return;

            frappe.call({
                method: "numerouno.numerouno.doctype.student_group.student_group.create_coarse_schedule",
                args: {
                    student_group: frm.doc.name,
                    from_time: values.from_time,
                    to_time: values.to_time
                },
                callback: function(r) {
                    if (!r.exc) {
                        frappe.show_alert({
                            message: __('Coarse Schedule Created'),
                            indicator: 'green'
                        });
                        frm.reload_doc(); // 🔁 Refresh the document
                    }
                },
                freeze: true,
                freeze_message: __('Creating Coarse Schedule...')
            });

            dialog.hide();
        }
    });

    dialog.show();
}


function show_assessment_dialog(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('Create Assessment Plan'),
        fields: [
            {
                label: __('Assessment Name'),
                fieldname: 'assessment_name',
                fieldtype: 'Data',
                reqd: 1,
            },
            {
                label: __('Assessment Group'),
                fieldname: 'assessment_group',
                fieldtype: 'Link',
                options: "Assessment Group",
                reqd: 1,
            },
            {
                label: __('Grading Scale'),
                fieldname: 'grading_scale',
                fieldtype: 'Link',
                options: "Grading Scale",
                reqd: 1,
            },
            { fieldtype: 'Column Break' },
            {
                label: __('Examiner'),
                fieldname: 'examiner',
                fieldtype: 'Link',
                options: "Instructor",
                reqd: 1,
            },
            {
                label: __('Supervisor'),
                fieldname: 'supervisor',
                fieldtype: 'Link',
                options: "Instructor",
                reqd: 1,
            },
            {
                label: __('Schedule Date'),
                fieldname: 'schedule_date',
                fieldtype: 'Date',
                default: frappe.datetime.get_today(),
                reqd: 1,
            },
            { fieldtype: 'Column Break' },
            {
                label: __('From Time'),
                fieldname: 'from_time',
                fieldtype: 'Time',
                default: frappe.datetime.now_time(),
                reqd: 1,
            },
            {
                label: __('To Time'),
                fieldname: 'to_time',
                fieldtype: 'Time',
                default: frappe.datetime.now_time(),
                reqd: 1,
            },
            {
                label: __('Maximum Assessment Score'),
                fieldname: 'maximum_assessment_score',
                fieldtype: 'Float',
                default: 100,
                reqd: 1,
            },
            {
                fieldtype: 'Section Break',
                label: __('Assessment Criteria')
            },
            {
                label: __('Assessment Criteria'),
                fieldname: 'assessment_criteria',
                fieldtype: 'Table',
                reqd: 1,
                fields: [
                    {
                        label: __('Criteria'),
                        fieldname: 'assessment_criteria',
                        fieldtype: 'Link',
                        options: 'Assessment Criteria',
                        in_list_view: 1,
                        reqd: 1
                    },
                    {
                        label: __('Maximum Score'),
                        fieldname: 'maximum_score',
                        fieldtype: 'Float',
                        in_list_view: 1,
                        reqd: 1
                    }
                ]
            }
        ],
        primary_action_label: __('Create'),
        primary_action(values) {
            if (!values) return;

            frappe.call({
                method: "numerouno.numerouno.doctype.assessment_plan.assessment_plan.create_assessment_plan",
                args: {
                    student_group: frm.doc.name,
                    assessment_data: values
                },
                callback: function (r) {
                    if (!r.exc) {
                        frappe.show_alert({
                            message: __('Assessment Plan Created'),
                            indicator: 'green'
                        });
                        dialog.hide();

                        if (r.message) {
                            frappe.set_route('Form', 'Assessment Plan', r.message);
                        }
                    }
                },
                freeze: true,
                freeze_message: __('Creating Assessment Plan...')
            });
        }
    });

    dialog.show();

    // ✅ Use layout_ready to ensure child table is initialized
    dialog.$wrapper.on('shown.bs.modal', () => {
        const table_field = dialog.fields_dict.assessment_criteria.df;
        const table_data = dialog.get_value('assessment_criteria') || [];

        // Only add if no row is already there
        if (table_data.length === 0) {
            dialog.fields_dict.assessment_criteria.df.data = [
                {
                    assessment_criteria: '',
                    maximum_score: 100
                }
            ];
            dialog.fields_dict.assessment_criteria.grid.refresh();
        }
    });
}

function force_commit_child_table_edits(grid) {
    grid.grid_rows.forEach(row => {
        if (row.doc && row.doc.__unsaved) {
            row.doc = Object.assign(row.doc, row.get_values());
        }
    });
}

function force_commit_child_table_edits(grid) {
    grid.grid_rows.forEach(row => {
        if (row.doc && row.doc.__unsaved) {
            row.doc = Object.assign(row.doc, row.get_values());
        }
    });
}


function show_bulk_assessment_result_dialog(frm) {
    const dialog = new frappe.ui.Dialog({
        title: __('Create Assessment Results (Bulk)'),
        fields: [
            {
                label: __('Assessment Plan'),
                fieldname: 'assessment_plan',
                fieldtype: 'Link',
                options: 'Assessment Plan',
                reqd: 1,
                get_query: () => ({
                    filters: {
                        docstatus: 1 // ✅ Only show submitted plans
                    }
                }),
                change() {
                    const plan = dialog.get_value('assessment_plan');
                    if (plan) {
                        frappe.call({
                            method: 'numerouno.numerouno.doctype.assessment_result.assessment_result.get_students_for_plan',
                            args: {
                                assessment_plan: plan
                            },
                            callback: function (r) {
                                if (r.message && r.message.length) {
                                    const data = r.message.map(student => ({
                                        student: student.name,
                                        student_name: student.student_name,
                                        assessment_criteria: '',
                                        score: '',
                                        comment: ''
                                    }));

                                    dialog.fields_dict.result_details.df.data = data;
                                    dialog.fields_dict.result_details.grid.refresh();
                                }
                            }
                        });
                    }
                }
            },
            {
                fieldtype: 'Section Break',
                label: __('Result Details')
            },
            {
                fieldtype: 'HTML',
                options: '<small style="color: gray;">💡 Tip: Press <b>Enter</b> after entering score/comment to save row.</small>'
            },
            {
                label: __('Student Scores'),
                fieldname: 'result_details',
                fieldtype: 'Table',
                cannot_add_rows: true,
                reqd: 1,
                fields: [
                    {
                        label: __('Student'),
                        fieldname: 'student',
                        fieldtype: 'Link',
                        options: 'Student',
                        in_list_view: 1,
                        read_only: 1
                    },
                    {
                        label: __('Student Name'),
                        fieldname: 'student_name',
                        fieldtype: 'Data',
                        in_list_view: 1,
                        read_only: 1
                    },
                    {
                        label: __('Assessment Criteria'),
                        fieldname: 'assessment_criteria',
                        fieldtype: 'Link',
                        options: 'Assessment Criteria',
                        in_list_view: 1
                    },
                    {
                        label: __('Score'),
                        fieldname: 'score',
                        fieldtype: 'Float',
                        // in_list_view: 1,
                        reqd: 1
                    },
                    {
                        label: __('Comment'),
                        fieldname: 'comment',
                        fieldtype: 'Data',  
                        // in_list_view: 1
                    }
                ]
            }
        ],
        primary_action_label: __('Create Results'),
        primary_action() {
            const grid = dialog.fields_dict.result_details.grid;
        
            // ✅ Blur the active element to commit any last-moment edits
            document.activeElement.blur();
        
            const result_data = grid.get_data();
        
            console.log("✅ FINAL result_data:", result_data);
        
            if (!result_data || !result_data.length) {
                frappe.msgprint(__('Please fill in result details.'));
                return;
            }
        
            const incomplete = result_data.filter(r => r.score === '' || r.score === null || r.score === undefined);
            if (incomplete.length > 0) {
                frappe.msgprint(__('Some rows are missing score values. Please complete all rows before submitting.'));
                return;
            }
        
            frappe.call({
                method: 'numerouno.numerouno.doctype.assessment_result.assessment_result.create_bulk_assessment_results',
                args: {
                    assessment_plan: dialog.get_value('assessment_plan'),
                    results_data: result_data
                },
                callback: function (r) {
                    if (!r.exc) {
                        frappe.msgprint({
                            title: __('Success'),
                            message: __('Created {0} Assessment Result(s)', [r.message.length]),
                            indicator: 'green'
                        });
                        dialog.hide();
        
                        if (r.message.length) {
                            frappe.set_route('Form', 'Assessment Result', r.message[0]);
                        }
                    }
                },
                freeze: true,
                freeze_message: __('Creating Assessment Results...')
            });
        }
        
        
        
        
    });

    dialog.show();

    // ✅ Make dialog larger
    dialog.$wrapper.css('width', '90%');
    dialog.$wrapper.find('.modal-dialog').css('max-width', '95%');
}

function add_bulk_pass_fail_result_button(frm) {
    if (!frm.doc.course) {
        return;
    }

    frappe.db.get_value('Course', frm.doc.course, 'custom_result_bulk').then(r => {
        if (r.message && cint(r.message.custom_result_bulk) === 1) {
            frm.add_custom_button(__('Submit Pass/Fail Results'), () => {
                show_bulk_pass_fail_result_dialog(frm);
            }, __('Actions'));
        }
    });
}

function show_bulk_pass_fail_result_dialog(frm) {
    frappe.call({
        method: 'numerouno.numerouno.doctype.assessment_result.assessment_result.get_students_for_bulk_pass_fail_result',
        args: {
            student_group: frm.doc.name
        },
        freeze: true,
        freeze_message: __('Loading students...')
    }).then(r => {
        const message = r.message || {};
        const students = message.students || [];
        if (!students.length) {
            frappe.msgprint(__('No active students found in this student group.'));
            return;
        }

        const dialog = new frappe.ui.Dialog({
            title: __('Submit Pass/Fail Results'),
            fields: [
                {
                    fieldtype: 'HTML',
                    options: `<div class="text-muted">
                        ${__('Assessment Plan')}: <b>${frappe.utils.escape_html(message.assessment_plan || '')}</b>
                    </div>`
                },
                {
                    fieldtype: 'Section Break',
                    label: __('Students')
                },
                {
                    label: __('Results'),
                    fieldname: 'results',
                    fieldtype: 'Table',
                    cannot_add_rows: true,
                    reqd: 1,
                    data: students.map(student => ({
                        student: student.student,
                        student_name: student.student_name,
                        result_status: student.result_status === 'Existing' ? '' : (student.result_status || 'Pass'),
                        assessment_result: student.assessment_result || ''
                    })),
                    fields: [
                        {
                            label: __('Student'),
                            fieldname: 'student',
                            fieldtype: 'Link',
                            options: 'Student',
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            label: __('Student Name'),
                            fieldname: 'student_name',
                            fieldtype: 'Data',
                            in_list_view: 1,
                            read_only: 1
                        },
                        {
                            label: __('Status'),
                            fieldname: 'result_status',
                            fieldtype: 'Select',
                            options: '\nPass\nFail',
                            in_list_view: 1,
                            read_only: 0
                        },
                        {
                            label: __('Assessment Result'),
                            fieldname: 'assessment_result',
                            fieldtype: 'Link',
                            options: 'Assessment Result',
                            in_list_view: 1,
                            read_only: 1
                        }
                    ]
                }
            ],
            primary_action_label: __('Submit Results'),
            primary_action() {
                document.activeElement.blur();
                const result_data = dialog.fields_dict.results.grid.get_data()
                    .filter(row => !row.assessment_result && row.result_status);

                if (!result_data.length) {
                    frappe.msgprint(__('Please select Pass or Fail for at least one student without an existing result.'));
                    return;
                }

                frappe.call({
                    method: 'numerouno.numerouno.doctype.assessment_result.assessment_result.create_bulk_pass_fail_assessment_results',
                    args: {
                        student_group: frm.doc.name,
                        results_data: result_data
                    },
                    freeze: true,
                    freeze_message: __('Submitting assessment results...'),
                    callback: function(res) {
                        if (res.exc) {
                            return;
                        }
                        const created = (res.message && res.message.created) || [];
                        const skipped = (res.message && res.message.skipped) || [];
                        frappe.msgprint({
                            title: __('Results Submitted'),
                            message: __('Submitted {0} result(s). Skipped {1}.', [created.length, skipped.length]),
                            indicator: 'green'
                        });
                        dialog.hide();
                        if (created.length) {
                            frappe.set_route('Form', 'Assessment Result', created[0].assessment_result);
                        }
                    }
                });
            }
        });

        dialog.show();
        dialog.$wrapper.find('.modal-dialog').css('max-width', '95%');
    });
}



function create_sales_order(frm) {
    const students = frm.doc.students || [];
    const qty = students.length;

    if (qty === 0) {
        frappe.msgprint(__('No students found in this group.'));
        return;
    }

    const dialog = new frappe.ui.Dialog({
        title: __('Create Sales Order'),
        fields: [
            {
                label: __('Item (Course Name)'),
                fieldname: 'item',
                fieldtype: 'Link',
                options: 'Item',
                reqd: 1
            },
            {
                label: __('Rate'),
                fieldname: 'rate',
                fieldtype: 'Currency',
                reqd: 1
            },
            {
                label: __('Also Create Sales Invoice'),
                fieldname: 'create_invoice',
                fieldtype: 'Check',
                default: 1
            }
        ],
        primary_action_label: __('Create'),
        primary_action(values) {
            frappe.call({
                method: "numerouno.numerouno.doctype.student_group.student_group.create_sales_order",
                args: {
                    student_group: frm.doc.name,
                    item_code: values.item,
                    rate: values.rate
                },
                callback: function(r) {
                    if (!r.exc && r.message) {
                        const sales_order_name = r.message;

                        if (values.create_invoice) {
                            frappe.call({
                                method: "numerouno.numerouno.doctype.student_group.student_group.create_sales_invoice",
                                args: { 
                                    student_group: frm.doc.name,
                                    sales_order: sales_order_name 
                                },
                                callback: function(res) {
                                    if (!res.exc && res.message) {
                                        const sales_invoice_name = r.message;
                                        frappe.show_alert({ message: __('Sales Invoice Created ',[sales_invoice_name]), indicator: 'green' });
                                        frappe.set_route('Form', 'Sales Invoice', res.message);
                                    }
                                }
                            });
                        } else {
                            frappe.show_alert({ message: __('Sales Order Created'), indicator: 'green' });
                            frappe.set_route('Form', 'Sales Order', sales_order_name);
                        }
                    }
                },
                freeze: true,
                freeze_message: __('Creating Sales Order...')
            });

            dialog.hide();
        }
    });

    dialog.show();
}
function create_sales_invoice(frm) {
  // 1) Ensure there are students
  const students = frm.doc.students || [];
  if (!students.length) {
    frappe.msgprint(__('No students found in this group.'));
    return;
  }

  // 2) Ensure a Sales Order was already created
  const so = frm.doc.custom_sales_order;
  if (!so) {
    frappe.msgprint(__('Please create a Sales Order first.'));
    return;
  }

  // 3) Verify the Sales Order exists before proceeding
  frappe.call({
    method: 'frappe.client.get',
    args: {
      doctype: 'Sales Order',
      name: so
    },
    callback: (r) => {
      if (r.exc || !r.message) {
        frappe.msgprint(__('Sales Order {0} not found. Please create a new Sales Order first.', [so]));
        return;
      }
      
      // 4) Confirm creation
      frappe.confirm(
        __('Create Sales Invoice from Sales Order {0}?', [so]),
        () => {
          frappe.call({
            method: 'numerouno.numerouno.doctype.student_group.student_group.create_sales_invoice',
            args: {
              student_group: frm.doc.name,
              sales_order: so
            },
            freeze: true,
            freeze_message: __('Creating Sales Invoice...'),
            callback: (r) => {
              if (!r.exc && r.message) {
                const si = r.message;
                frappe.show_alert({
                  message: __('Sales Invoice {0} Created', [si]),
                  indicator: 'green'
                });
                // reload to pull in custom_sales_invoice
                frm.reload_doc().then(() => {
                  frappe.set_route('Form', 'Sales Invoice', si);
                });
              } else if (r.exc) {
                frappe.msgprint(__('Error creating Sales Invoice: {0}', [r.exc]));
              }
            }
          });
        }
      );
    }
  });
}

function create_sales_orders_multi(frm) {
    // Check if there are students
    const students = frm.doc.students || [];
    if (students.length === 0) {
        frappe.msgprint(__('No students found in this group.'));
        return;
    }

    // Confirm creation
    frappe.confirm(
        __('Create separate Sales Orders for each customer and payment mode combination?'),
        () => {
            frappe.call({
                method: "numerouno.numerouno.doctype.student_group.student_group.create_sales_order_from_student_group",
                args: {
                    student_group_name: frm.doc.name
                },
                freeze: true,
                freeze_message: __('Creating Sales Orders...'),
                callback: function(r) {
                    if (!r.exc) {
                        frappe.show_alert({ 
                            message: __('Sales Orders created successfully'), 
                            indicator: 'green' 
                        });
                        // Reload the form to show updated data
                        frm.reload_doc();
                    } else {
                        frappe.msgprint(__('Error creating Sales Orders: {0}', [r.exc]));
                    }
                }
            });
        }
    );
}
