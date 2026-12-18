frappe.provide("numerouno.paf");

frappe.pages["performance-appraisal-form"].on_page_load = function (wrapper) {
	if (wrapper.performance_appraisal_form) {
		return;
	}
	if (!$("#performance-appraisal-form-css").length) {
		$(
			'<link id="performance-appraisal-form-css" rel="stylesheet" type="text/css" href="/assets/numerouno/css/performance_appraisal_form.css?v=2">'
		).appendTo("head");
	}
	const page =
		wrapper.page && wrapper.page.main && wrapper.page.main.length
			? wrapper.page
			: frappe.ui.make_app_page({
					parent: wrapper,
					title: __("Performance Appraisal Portal"),
					single_column: true,
			  });
	page.main.addClass("performance-appraisal-form-page");
	wrapper.performance_appraisal_form = new numerouno.paf.Form(page);
};

frappe.pages["performance-appraisal-form"].on_page_show = function (wrapper) {
	if (!wrapper.performance_appraisal_form) {
		frappe.pages["performance-appraisal-form"].on_page_load(wrapper);
		return;
	}
	wrapper.performance_appraisal_form.resolve_route_and_load();
};

numerouno.paf.Form = class {
	constructor(page) {
		this.page = page;
		this.doc = null;
		this.portal = null;
		this.saving = false;
		this.status_filter = "All";
		this.search = "";
		this.$root = $('<div class="paf-root"></div>').appendTo(this.page.main);
		this.bind_events();
		this.resolve_route_and_load();
	}

	make_portal_actions() {
		this.page.clear_actions();
		this.page.clear_inner_toolbar();
		this.page.set_title(__("Performance Appraisal Portal"));
		this.page.set_primary_action(__("Refresh"), () => this.load_portal());
		if (this.portal?.is_hr) {
			this.page.add_inner_button(__("New Appraisal"), () => this.show_new_dialog(), __("Actions"));
		}
		this.page.add_inner_button(__("My Appraisal"), () => this.open_my_appraisal(), __("Actions"));
	}

	make_form_actions() {
		this.page.clear_actions();
		this.page.clear_inner_toolbar();
		this.page.set_title(__("Performance Appraisal Form"));
		this.page.add_inner_button(__("Portal Home"), () => {
			frappe.set_route("performance-appraisal-form");
			this.load_portal();
		});
		const access = this.doc?.access || {};
		if (access.can_edit || access.can_edit_employee_notes) {
			this.page.set_primary_action(__("Save"), () => this.save());
		}
		this.page.add_inner_button(__("Print"), () => this.print_doc(), __("Actions"));
		if (access.can_edit || access.is_hr) {
			this.page.add_inner_button(__("Submit"), () => this.submit_doc(), __("Actions"));
		}
		if (access.is_hr) {
			this.page.add_inner_button(__("Cancel"), () => this.cancel_doc(), __("Actions"));
			this.page.add_inner_button(__("Amend"), () => this.amend_doc(), __("Actions"));
		}
		this.page.add_inner_button(__("Open ERP Appraisal"), () => this.open_erp_form(), __("Actions"));
	}

	bind_events() {
		this.$root.on("click", ".paf-stat-card", (e) => {
			e.preventDefault();
			const status = $(e.currentTarget).data("status") || "All";
			this.status_filter = status;
			this.load_portal();
		});
		this.$root.on("click", ".paf-open-row", (e) => {
			e.preventDefault();
			const $btn = $(e.currentTarget);
			const appraisal = $btn.data("appraisal");
			const employee = $btn.data("employee");
			if (appraisal) {
				this.fetch_form({ docname: appraisal });
			} else if (employee) {
				this.fetch_form({ employee });
			}
		});
		this.$root.on("click", ".paf-open-mine", (e) => {
			e.preventDefault();
			this.open_my_appraisal();
		});
		this.$root.on("input", ".paf-search", frappe.utils.debounce((e) => {
			this.search = ($(e.currentTarget).val() || "").trim();
			this.load_portal();
		}, 400));
		this.$root.on("change", ".paf-status-filter", (e) => {
			this.status_filter = $(e.currentTarget).val() || "All";
			this.load_portal();
		});
		this.$root.on("click", ".paf-new-btn", (e) => {
			e.preventDefault();
			this.show_new_dialog();
		});
		this.$root.on("input change", ".paf-rating, .paf-remarks, .paf-field", () => {
			this.recalc_totals();
		});
	}

	resolve_route_and_load() {
		const route = frappe.get_route() || [];
		const docname = (route[1] || frappe.route_options?.name || "").trim();
		const employee = (frappe.route_options?.employee || "").trim();
		if (frappe.route_options) {
			delete frappe.route_options.name;
			delete frappe.route_options.employee;
		}
		if (docname) {
			this.fetch_form({ docname });
			return;
		}
		if (employee) {
			this.fetch_form({ employee });
			return;
		}
		this.load_portal();
	}

	load_portal() {
		frappe.call({
			method:
				"numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form.get_portal_context",
			args: {
				status_filter: this.status_filter,
				search: this.search,
			},
			freeze: true,
			freeze_message: __("Loading portal..."),
			callback: (r) => {
				this.portal = r.message;
				this.doc = null;
				this.make_portal_actions();
				this.render_portal();
				const route = frappe.get_route() || [];
				if (route[1]) {
					frappe.set_route("performance-appraisal-form");
				}
			},
		});
	}

	open_my_appraisal() {
		const mine = this.portal?.my_appraisal;
		if (!mine && !this.portal?.session_employee) {
			frappe.msgprint(__("No Employee record is linked to your user."));
			return;
		}
		if (mine?.appraisal) {
			this.fetch_form({ docname: mine.appraisal });
		} else {
			this.fetch_form({ employee: mine?.employee || this.portal.session_employee });
		}
	}

	show_new_dialog() {
		const d = new frappe.ui.Dialog({
			title: __("New Performance Appraisal"),
			fields: [
				{
					fieldtype: "Link",
					options: "Employee",
					fieldname: "employee",
					label: __("Employee"),
					reqd: 1,
					get_query: () => ({ filters: { status: "Active" } }),
				},
			],
			primary_action_label: __("Open Form"),
			primary_action: (values) => {
				d.hide();
				this.fetch_form({ employee: values.employee });
			},
		});
		d.show();
	}

	esc(v) {
		return frappe.utils.escape_html(v == null ? "" : String(v));
	}

	status_badge(status) {
		const map = {
			Completed: "green",
			"In Progress": "blue",
			Pending: "orange",
			"Not Started": "gray",
			Cancelled: "red",
		};
		const color = map[status] || "gray";
		return `<span class="indicator-pill ${color} paf-badge">${this.esc(status)}</span>`;
	}

	render_portal() {
		const p = this.portal || {};
		const c = p.counts || {};
		const mine = p.my_appraisal;
		const rows = p.rows || [];

		const cards = [
			{
				key: "All",
				label: __("Employees"),
				value: c.total_employees || 0,
				sub: `${p.pct_done || 0}% ${__("complete")}`,
			},
			{ key: "Completed", label: __("Completed"), value: c.completed || 0, sub: __("Submitted") },
			{ key: "In Progress", label: __("In Progress"), value: c.in_progress || 0, sub: __("Scores started") },
			{
				key: "Pending",
				label: __("Pending"),
				value: (c.pending || 0) + (c.not_started || 0),
				sub: __("Draft / not started"),
			},
		];

		const card_html = cards
			.map((card) => {
				const active = this.status_filter === card.key ? "active" : "";
				return `
				<button type="button" class="paf-stat-card ${active}" data-status="${this.esc(card.key)}">
					<div class="paf-stat-value">${this.esc(card.value)}</div>
					<div class="paf-stat-label">${this.esc(card.label)}</div>
					<div class="paf-stat-sub">${this.esc(card.sub)}</div>
				</button>`;
			})
			.join("");

		const mine_html = mine
			? `
			<div class="paf-mine">
				<div>
					<div class="paf-mine-title">${__("Your appraisal")}</div>
					<div class="paf-mine-name">${this.esc(mine.employee_name)} · ${this.status_badge(mine.status)}</div>
					${
						mine.score_percentage != null && mine.status !== "Not Started"
							? `<div class="paf-mine-score">${this.esc(Number(mine.score_percentage).toFixed(1))}% — ${this.esc(
									mine.performance_band || ""
							  )}</div>`
							: ""
					}
				</div>
				<button class="btn btn-primary btn-sm paf-open-mine">${mine.appraisal ? __("Open") : __("Start")}</button>
			</div>`
			: `
			<div class="paf-mine muted">
				<div>${__("No Employee linked to your login — ask HR to set User ID on your Employee record.")}</div>
			</div>`;

		const table_rows = rows.length
			? rows
					.map((row) => {
						const action_label = row.appraisal ? __("Open") : __("Start");
						return `
					<tr>
						<td>
							<div class="paf-emp-name">${this.esc(row.employee_name)}</div>
							<div class="paf-emp-id text-muted">${this.esc(row.employee)}</div>
						</td>
						<td>${this.esc(row.department || "—")}</td>
						<td>${this.esc(row.designation || "—")}</td>
						<td>${this.status_badge(row.status)}</td>
						<td class="text-center">${
							row.score_percentage != null && row.status !== "Not Started"
								? this.esc(Number(row.score_percentage).toFixed(1)) + "%"
								: "—"
						}</td>
						<td>${this.esc(row.appraiser || "—")}</td>
						<td>${this.esc(row.line_manager || "—")}</td>
						<td>${(row.my_roles || []).map((r) => `<span class="paf-role">${this.esc(r)}</span>`).join(" ")}</td>
						<td>
							<button class="btn btn-default btn-xs paf-open-row"
								data-appraisal="${this.esc(row.appraisal || "")}"
								data-employee="${this.esc(row.employee)}">${action_label}</button>
						</td>
					</tr>`;
					})
					.join("")
			: `<tr><td colspan="9" class="text-center text-muted p-4">${__(
					"No employees match this view."
			  )}</td></tr>`;

		const scope_note = p.is_hr
			? __("Showing all active employees (HR view).")
			: __("Showing appraisals where you are the employee, appraiser, or line manager.");

		this.$root.html(`
			<div class="paf-portal">
				<div class="paf-portal-head">
					<div>
						<h3>${__("Performance Appraisal Portal")}</h3>
						<p class="text-muted">${this.esc(p.cycle || "")} · ${this.esc(p.form_ref || "")}</p>
					</div>
					${p.is_hr ? `<button class="btn btn-primary btn-sm paf-new-btn">${__("New Appraisal")}</button>` : ""}
				</div>

				${mine_html}

				<div class="paf-stats">${card_html}</div>
				<div class="paf-progress-wrap">
					<div class="paf-progress-label">
						<span>${__("Completion")}</span>
						<strong>${this.esc(p.pct_done || 0)}%</strong>
						<span class="text-muted">(${this.esc(c.completed || 0)} / ${this.esc(c.total_employees || 0)})</span>
					</div>
					<div class="paf-progress-bar"><div class="paf-progress-fill" style="width:${this.esc(
						p.pct_done || 0
					)}%"></div></div>
				</div>

				<div class="paf-filters">
					<input type="search" class="form-control paf-search" placeholder="${__(
						"Search employee, department, appraiser..."
					)}" value="${this.esc(this.search)}">
					<select class="form-control paf-status-filter">
						${["All", "Completed", "In Progress", "Pending", "Not Started"]
							.map(
								(s) =>
									`<option value="${s}" ${this.status_filter === s ? "selected" : ""}>${__(s)}</option>`
							)
							.join("")}
					</select>
				</div>
				<p class="paf-scope-note">${scope_note}</p>

				<div class="paf-table-wrap">
					<table class="table table-bordered paf-list-table">
						<thead>
							<tr>
								<th>${__("Employee")}</th>
								<th>${__("Department")}</th>
								<th>${__("Designation")}</th>
								<th>${__("Status")}</th>
								<th>${__("Score")}</th>
								<th>${__("Appraiser")}</th>
								<th>${__("Line Manager")}</th>
								<th>${__("Your role")}</th>
								<th></th>
							</tr>
						</thead>
						<tbody>${table_rows}</tbody>
					</table>
				</div>
			</div>
		`);
	}

	fetch_form(args) {
		frappe.call({
			method:
				"numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form.get_form_data",
			args: args,
			freeze: true,
			freeze_message: __("Loading form..."),
			callback: (r) => {
				this.doc = r.message;
				this.make_form_actions();
				this.render_form();
				if (this.doc?.name) {
					frappe.set_route("performance-appraisal-form", this.doc.name);
				}
			},
		});
	}

	render_form() {
		const d = this.doc || {};
		const access = d.access || {};
		const submitted = cint(d.docstatus) === 1;
		const can_edit_scores = !submitted && !!access.can_edit;
		const can_edit_notes = !submitted && !!(access.can_edit || access.can_edit_employee_notes);

		const bands = (d.rating_bands || [])
			.map(
				(b) => `
			<tr>
				<td class="paf-c paf-b">${this.esc(b.scale)}</td>
				<td class="paf-c">${this.esc(b.rating)}</td>
				<td>${this.esc(b.description)}</td>
			</tr>`
			)
			.join("");

		const goal_rows = (d.goals || [])
			.map((row, idx) => {
				const score_val = row.score === "" || row.score == null ? "" : row.score;
				return `
				<tr data-idx="${idx}">
					<td class="paf-b">${this.esc(row.kra)}</td>
					<td>${this.esc(row.description)}</td>
					<td class="paf-c">${this.esc(row.per_weightage)}</td>
					<td class="paf-c">
						<input type="number" min="0" max="5" step="0.5" class="paf-rating"
							data-field="score" value="${this.esc(score_val)}"
							${can_edit_scores ? "" : "disabled"} placeholder="0-5">
					</td>
					<td>
						<textarea class="paf-remarks" data-field="custom_remarks"
							${can_edit_scores ? "" : "disabled"}>${this.esc(row.custom_remarks || "")}</textarea>
					</td>
				</tr>`;
			})
			.join("");

		const role_bits = [];
		if (access.is_employee) role_bits.push(__("Employee"));
		if (access.is_appraiser) role_bits.push(__("Appraiser"));
		if (access.is_line_manager) role_bits.push(__("Line Manager"));
		if (access.is_hr) role_bits.push(__("HR"));

		const status =
			cint(d.docstatus) === 1 ? __("Submitted") : d.name ? __("Draft") : __("New");

		this.$root.html(`
			<div class="paf-toolbar-note">
				<button class="btn btn-xs btn-default" onclick="frappe.set_route('performance-appraisal-form')">${__(
					"← Portal"
				)}</button>
				${__("NUTC Performance Appraisal")} —
				<strong>${this.esc(d.name || __("unsaved"))}</strong>
				(${this.esc(status)})
				${role_bits.length ? ` · ${role_bits.map((r) => this.esc(r)).join(" / ")}` : ""}
				· ${this.esc(d.form_ref || "")}
			</div>
			<div class="paf-doc-wrap">
				<div class="paf-doc">
					<div class="paf-title">PERFORMANCE APPRAISAL FORM</div>

					<div class="paf-section">SECTION I : APPRAISAL INFORMATION</div>
					<table class="paf-table">
						<tr>
							<td width="30%">
								<span class="paf-b">Employee Name:</span><br>
								<input type="text" class="paf-readonly" value="${this.esc(d.employee_name)}" readonly>
								<input type="hidden" class="paf-field" data-field="employee" value="${this.esc(d.employee)}">
							</td>
							<td width="20%">
								<span class="paf-b">Emp. No.:</span><br>
								<input type="text" class="paf-readonly" value="${this.esc(d.employee)}" readonly>
							</td>
							<td width="30%">
								<span class="paf-b">Appraiser Name:</span><br>
								<input type="text" class="paf-field" data-field="custom_appraiser_name"
									value="${this.esc(d.custom_appraiser_name)}" ${can_edit_scores ? "" : "readonly"}>
							</td>
							<td width="20%">
								<span class="paf-b">Emp. No.:</span><br>
								<input type="text" class="paf-field" data-field="custom_appraiser"
									value="${this.esc(d.custom_appraiser)}" ${can_edit_scores ? "" : "readonly"}
									placeholder="${__("Employee ID")}">
							</td>
						</tr>
						<tr>
							<td colspan="2">
								<span class="paf-b">Position Title:</span>
								<input type="text" class="paf-readonly" value="${this.esc(d.designation)}" readonly>
							</td>
							<td colspan="2">
								<span class="paf-b">Line Manager Emp. No.:</span>
								<input type="text" class="paf-field" data-field="custom_line_manager"
									value="${this.esc(d.custom_line_manager)}" ${can_edit_scores ? "" : "readonly"}>
							</td>
						</tr>
						<tr>
							<td colspan="4">
								<span class="paf-b">Division:</span>
								<input type="text" class="paf-field" data-field="custom_division"
									value="${this.esc(d.custom_division)}" ${can_edit_scores ? "" : "readonly"}>
							</td>
						</tr>
						<tr>
							<td colspan="4">
								<span class="paf-b">Appraisal Year:</span>
								<input type="text" class="paf-field" data-field="custom_appraisal_year"
									value="${this.esc(d.custom_appraisal_year)}" ${can_edit_scores ? "" : "readonly"}>
								<input type="hidden" class="paf-field" data-field="appraisal_cycle"
									value="${this.esc(d.appraisal_cycle)}">
							</td>
						</tr>
					</table>

					<div class="paf-section">SECTION II : RATING SCALE &amp; DESCRIPTION</div>
					<table class="paf-table">
						<tr>
							<th width="12%">Rating Scale</th>
							<th width="18%">Rating</th>
							<th>Description</th>
						</tr>
						${bands}
					</table>

					<div class="paf-section">SECTION III : RATING BY APPRAISER</div>
					<table class="paf-table paf-goals-table">
						<tr>
							<th width="16%">COMPETENCY</th>
							<th width="36%">DESCRIPTION</th>
							<th width="8%">WEIGHT %</th>
							<th width="10%">RATING</th>
							<th width="30%">REMARKS</th>
						</tr>
						${goal_rows}
					</table>

					<table class="paf-table">
						<tr>
							<td>
								<span class="paf-b">Professional Development Identified:</span>
								<textarea class="paf-field" data-field="custom_professional_development"
									${can_edit_notes ? "" : "disabled"}>${this.esc(
										d.custom_professional_development || ""
									)}</textarea>
							</td>
						</tr>
						<tr>
							<td>
								<span class="paf-b">Overall Performance Remarks:</span>
								<textarea class="paf-field" data-field="remarks"
									${can_edit_scores ? "" : "disabled"}>${this.esc(d.remarks || "")}</textarea>
							</td>
						</tr>
						<tr>
							<td>
								<span class="paf-b">Overall Performance Rating:</span>
								<span class="paf-overall">
									<strong class="paf-pct">${this.esc(
										d.custom_score_percentage
											? Number(d.custom_score_percentage).toFixed(1)
											: ""
									)}</strong>%
									— <strong class="paf-band">${this.esc(d.custom_performance_band || "")}</strong>
								</span>
							</td>
						</tr>
					</table>

					<table class="paf-table">
						<tr>
							<th width="20%"></th>
							<th width="35%">Name</th>
							<th width="25%">Signature</th>
							<th width="20%">Date</th>
						</tr>
						<tr>
							<td class="paf-b">Employee</td>
							<td>${this.esc(d.employee_name)}</td>
							<td></td>
							<td></td>
						</tr>
						<tr>
							<td class="paf-b">Appraiser</td>
							<td>
								<input type="text" class="paf-field" data-field="custom_appraiser_name"
									value="${this.esc(d.custom_appraiser_name)}" ${can_edit_scores ? "" : "readonly"}>
							</td>
							<td></td>
							<td></td>
						</tr>
						<tr>
							<td class="paf-b">Line Manager</td>
							<td>
								<input type="text" class="paf-field" data-field="custom_line_manager_name"
									value="${this.esc(d.custom_line_manager_name)}" ${can_edit_scores ? "" : "readonly"}>
							</td>
							<td></td>
							<td></td>
						</tr>
					</table>

					<div class="paf-foot">${this.esc(d.form_ref || "NUTC-P22-F07.1 - Rev. 1 - August 2025")}</div>
				</div>
			</div>
		`);

		this.recalc_totals();
	}

	collect_data() {
		const d = Object.assign({}, this.doc || {});
		this.$root.find(".paf-field").each((_, el) => {
			const $el = $(el);
			const field = $el.data("field");
			if (!field) return;
			d[field] = $el.val();
		});

		const goals = [];
		this.$root.find(".paf-goals-table tr[data-idx]").each((_, tr) => {
			const $tr = $(tr);
			const idx = cint($tr.data("idx"));
			const base = (this.doc.goals || [])[idx] || {};
			goals.push({
				kra: base.kra,
				description: base.description,
				per_weightage: flt(base.per_weightage),
				score: $tr.find(".paf-rating").val(),
				custom_remarks: $tr.find(".paf-remarks").val(),
			});
		});
		d.goals = goals;
		return d;
	}

	band_for(pct) {
		pct = flt(pct);
		if (pct >= 90) return "Outstanding";
		if (pct >= 80) return "Exceeding";
		if (pct >= 65) return "Proficient";
		if (pct >= 50) return "Inconsistent";
		return pct ? "Unsatisfactory" : "";
	}

	recalc_totals() {
		let total = 0;
		this.$root.find(".paf-goals-table tr[data-idx]").each((_, tr) => {
			const $tr = $(tr);
			const idx = cint($tr.data("idx"));
			const weight = flt((this.doc?.goals || [])[idx]?.per_weightage);
			const score = flt($tr.find(".paf-rating").val());
			total += (score * weight) / 100.0;
		});
		const pct = flt(total * 20, 2);
		const band = this.band_for(pct);
		this.$root.find(".paf-pct").text(pct ? pct.toFixed(1) : "");
		this.$root.find(".paf-band").text(band);
	}

	save() {
		if (this.saving) return;
		if (cint(this.doc?.docstatus) === 1) {
			frappe.msgprint(__("Submitted form is locked."));
			return;
		}
		const data = this.collect_data();
		if (!data.employee) {
			frappe.msgprint(__("Employee is required"));
			return;
		}
		this.saving = true;
		frappe.call({
			method:
				"numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form.save_form",
			args: { data },
			freeze: true,
			freeze_message: __("Saving..."),
			callback: (r) => {
				this.doc = r.message;
				frappe.show_alert({ message: __("Saved {0}", [this.doc.name]), indicator: "green" });
				this.make_form_actions();
				this.render_form();
				frappe.set_route("performance-appraisal-form", this.doc.name);
			},
			always: () => {
				this.saving = false;
			},
		});
	}

	print_doc() {
		if (!this.doc?.name) {
			frappe.msgprint(__("Save the form before printing"));
			return;
		}
		window.open(
			`/printview?doctype=Appraisal&name=${encodeURIComponent(
				this.doc.name
			)}&format=${encodeURIComponent("NUTC Performance Appraisal Form")}&no_letterhead=1`,
			"_blank"
		);
	}

	submit_doc() {
		if (!this.doc?.name) {
			frappe.msgprint(__("Save first"));
			return;
		}
		frappe.confirm(__("Submit this appraisal?"), () => {
			frappe.call({
				method:
					"numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form.submit_form",
				args: { docname: this.doc.name },
				freeze: true,
				callback: (r) => {
					this.doc = r.message;
					this.make_form_actions();
					this.render_form();
					frappe.show_alert({ message: __("Submitted"), indicator: "green" });
				},
			});
		});
	}

	cancel_doc() {
		if (!this.doc?.name || cint(this.doc.docstatus) !== 1) return;
		frappe.confirm(__("Cancel this appraisal?"), () => {
			frappe.call({
				method:
					"numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form.cancel_form",
				args: { docname: this.doc.name },
				freeze: true,
				callback: (r) => {
					this.doc = r.message;
					this.make_form_actions();
					this.render_form();
				},
			});
		});
	}

	amend_doc() {
		if (!this.doc?.name) return;
		frappe.call({
			method:
				"numerouno.numerouno.page.performance_appraisal_form.performance_appraisal_form.amend_form",
			args: { docname: this.doc.name },
			freeze: true,
			callback: (r) => {
				this.doc = r.message;
				frappe.set_route("performance-appraisal-form", this.doc.name);
				this.make_form_actions();
				this.render_form();
			},
		});
	}

	open_erp_form() {
		if (!this.doc?.name) {
			frappe.msgprint(__("Save first"));
			return;
		}
		frappe.set_route("Form", "Appraisal", this.doc.name);
	}
};
