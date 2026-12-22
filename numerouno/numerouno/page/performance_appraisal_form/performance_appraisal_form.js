frappe.provide("numerouno.paf");

frappe.pages["performance-appraisal-form"].on_page_load = function (wrapper) {
	if (wrapper.performance_appraisal_form) {
		return;
	}
	if (!$("#performance-appraisal-form-css").length) {
		$(
			'<link id="performance-appraisal-form-css" rel="stylesheet" type="text/css" href="/assets/numerouno/css/performance_appraisal_form.css?v=6">'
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
		this.mode = "portal";
		this.tab = "appraisals";
		this.pdp_filter = "All";
		this.pdp_doc = null;
		this.$root = $('<div class="paf-root"></div>').appendTo(this.page.main);
		this.bind_events();
		this.resolve_route_and_load();
	}

	make_pdp_actions() {
		this.page.clear_actions();
		this.page.clear_inner_toolbar();
		this.page.set_title(__("Personal Development Plan"));
		this.page.add_inner_button(__("Portal Home"), () => {
			this.tab = "pdp";
			this.load_portal();
		});
		const access = this.pdp_doc?.access || {};
		if (access.can_edit || access.can_sign_employee || access.can_sign_line_manager || access.can_sign_hr) {
			this.page.set_primary_action(__("Save"), () => this.save_pdp());
		}
		this.page.add_inner_button(__("Print"), () => window.print(), __("Actions"));
		if (this.pdp_doc?.appraisal) {
			this.page.add_inner_button(
				__("Open Appraisal"),
				() => this.fetch_form({ docname: this.pdp_doc.appraisal }),
				__("Actions")
			);
		}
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
			this.tab = "appraisals";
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
		this.page.add_inner_button(__("Personal Development Plan"), () => {
			if (this.doc?.employee) {
				this.fetch_pdp({ employee: this.doc.employee, year: this.doc.custom_appraisal_year });
			}
		}, __("Actions"));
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
		// Back to the portal list. Do not rely on the route changing: an unsaved form
		// is already on "performance-appraisal-form", so set_route would be a no-op.
		this.$root.on("click", ".paf-back-btn", (e) => {
			e.preventDefault();
			this.tab = this.mode === "pdp" ? "pdp" : "appraisals";
			this.load_portal();
		});
		this.$root.on("click", ".paf-tab", (e) => {
			e.preventDefault();
			this.tab = $(e.currentTarget).data("tab") || "appraisals";
			this.load_portal();
		});
		this.$root.on("click", ".paf-pdp-card", (e) => {
			e.preventDefault();
			this.pdp_filter = $(e.currentTarget).data("status") || "All";
			this.render_portal();
		});
		this.$root.on("click", ".paf-open-pdp-row", (e) => {
			e.preventDefault();
			const $btn = $(e.currentTarget);
			if ($btn.data("pdp")) {
				this.fetch_pdp({ docname: $btn.data("pdp") });
			} else {
				this.fetch_pdp({ employee: $btn.data("employee"), year: this.portal?.year });
			}
		});
		this.$root.on("click", ".paf-open-pdp", (e) => {
			e.preventDefault();
			if (!this.doc?.employee) return;
			this.fetch_pdp({ employee: this.doc.employee, year: this.doc.custom_appraisal_year });
		});
		this.$root.on("change", ".paf-category", (e) => {
			this.change_category($(e.currentTarget).val());
		});
		this.$root.on("click", ".paf-add-row", (e) => {
			e.preventDefault();
			const table = $(e.currentTarget).data("table");
			this.$root.find(`tbody[data-table="${table}"]`).append(this.pdp_row_html(table, {}, true));
		});
		this.$root.on("click", ".paf-del-row", (e) => {
			e.preventDefault();
			$(e.currentTarget).closest("tr").remove();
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
		this.$root.on("input change", ".paf-rating", (e) => {
			this.clamp_rating($(e.currentTarget));
			this.recalc_totals();
		});
		this.$root.on("input change", ".paf-remarks, .paf-field", () => {
			this.recalc_totals();
		});
		this.$root.on("click", ".paf-sig-open", (e) => {
			e.preventDefault();
			const $wrap = $(e.currentTarget).closest(".paf-sig-wrap");
			if ($wrap.hasClass("paf-sig-locked")) return;
			this.open_signature_modal($wrap);
		});
		this.$root.on("click", ".paf-sig-box", (e) => {
			e.preventDefault();
			const $wrap = $(e.currentTarget).closest(".paf-sig-wrap");
			if ($wrap.hasClass("paf-sig-locked")) return;
			this.open_signature_modal($wrap);
		});
		this.$root.on("click", ".paf-sig-clear", (e) => {
			e.preventDefault();
			const $wrap = $(e.currentTarget).closest(".paf-sig-wrap");
			if ($wrap.hasClass("paf-sig-locked")) return;
			this.set_signature_preview($wrap, "");
		});
	}

	signature_cell(role, value, can_sign, signed_on, prefix = "custom_") {
		const locked = !can_sign;
		const has = !!value;
		const preview = has
			? `<img src="${value}" class="paf-sig-img" alt="${__("Signature")}">`
			: `<span class="paf-sig-placeholder">${__("Tap to sign")}</span>`;
		return `
			<div class="paf-sig-wrap ${locked ? "paf-sig-locked" : ""}" data-role="${this.esc(role)}">
				<div class="paf-sig-box ${has ? "has-sig" : ""}">${preview}</div>
				<input type="hidden" class="paf-sig-value" data-field="${this.esc(prefix)}${this.esc(role)}_signature"
					value="${this.esc(value || "")}">
				<div class="paf-sig-actions">
					${
						locked
							? has
								? `<span class="paf-sig-done">${__("Signed")}</span>`
								: `<span class="text-muted">${__("Awaiting")}</span>`
							: `<button type="button" class="btn btn-xs btn-primary paf-sig-open">${__("Sign")}</button>
							   <button type="button" class="btn btn-xs btn-default paf-sig-clear" ${
									has ? "" : "disabled"
							   }>${__("Clear")}</button>`
					}
				</div>
				${signed_on ? `<div class="paf-sig-date">${this.esc(signed_on)}</div>` : ""}
			</div>`;
	}

	set_signature_preview($wrap, dataUrl) {
		const $box = $wrap.find(".paf-sig-box");
		$wrap.find(".paf-sig-value").val(dataUrl || "");
		if (dataUrl) {
			$box.addClass("has-sig").html(`<img src="${dataUrl}" class="paf-sig-img" alt="${__("Signature")}">`);
			$wrap.find(".paf-sig-clear").prop("disabled", false);
		} else {
			$box.removeClass("has-sig").html(`<span class="paf-sig-placeholder">${__("Tap to sign")}</span>`);
			$wrap.find(".paf-sig-clear").prop("disabled", true);
		}
	}

	open_signature_modal($wrap) {
		const existing = $wrap.find(".paf-sig-value").val() || "";
		const role = $wrap.data("role") || "employee";
		const dialog = new frappe.ui.Dialog({
			title: __("Sign as {0}", [
				{ gm: "General Manager", hr: "HR", line_manager: "Line Manager" }[role] ||
					frappe.model.unscrub(role),
			]),
			size: "large",
			fields: [{ fieldtype: "HTML", fieldname: "pad" }],
			primary_action_label: __("Save Signature"),
			primary_action: () => {
				const canvas = dialog.$wrapper.find(".paf-sig-canvas")[0];
				if (!canvas || this._canvas_blank(canvas)) {
					frappe.msgprint(__("Please draw your signature first."));
					return;
				}
				this.set_signature_preview($wrap, canvas.toDataURL("image/png"));
				dialog.hide();
				frappe.show_alert({ message: __("Signature captured — click Save to store it"), indicator: "green" });
			},
		});
		dialog.fields_dict.pad.$wrapper.html(`
			<p class="text-muted">${__("Draw your signature below (mouse or finger).")}</p>
			<canvas class="paf-sig-canvas" width="560" height="180"></canvas>
			<div style="margin-top:8px">
				<button type="button" class="btn btn-default btn-sm paf-modal-clear">${__("Clear")}</button>
			</div>
		`);
		const canvas = dialog.fields_dict.pad.$wrapper.find(".paf-sig-canvas")[0];
		const pad = this._bind_canvas(canvas);
		dialog.fields_dict.pad.$wrapper.find(".paf-modal-clear").on("click", (e) => {
			e.preventDefault();
			pad.clear();
		});
		if (existing) pad.load(existing);
		dialog.onhide = () => pad.destroy();
		dialog.show();
	}

	_canvas_blank(canvas) {
		const ctx = canvas.getContext("2d");
		const pixels = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
		return !pixels.some((c) => c !== 0);
	}

	_bind_canvas(canvas) {
		const ctx = canvas.getContext("2d");
		let drawing = false;
		const ratio = window.devicePixelRatio || 1;
		const w = 560;
		const h = 180;
		canvas.width = w * ratio;
		canvas.height = h * ratio;
		canvas.style.width = w + "px";
		canvas.style.height = h + "px";
		ctx.scale(ratio, ratio);
		ctx.lineWidth = 2.2;
		ctx.lineCap = "round";
		ctx.strokeStyle = "#0f3d4c";

		const pos = (e) => {
			const rect = canvas.getBoundingClientRect();
			const src = e.touches ? e.touches[0] : e;
			return { x: src.clientX - rect.left, y: src.clientY - rect.top };
		};
		const start = (e) => {
			e.preventDefault();
			drawing = true;
			const p = pos(e);
			ctx.beginPath();
			ctx.moveTo(p.x, p.y);
		};
		const move = (e) => {
			if (!drawing) return;
			e.preventDefault();
			const p = pos(e);
			ctx.lineTo(p.x, p.y);
			ctx.stroke();
		};
		const end = () => {
			drawing = false;
		};
		canvas.addEventListener("mousedown", start);
		canvas.addEventListener("mousemove", move);
		canvas.addEventListener("mouseup", end);
		canvas.addEventListener("mouseleave", end);
		canvas.addEventListener("touchstart", start, { passive: false });
		canvas.addEventListener("touchmove", move, { passive: false });
		canvas.addEventListener("touchend", end);

		return {
			clear: () => ctx.clearRect(0, 0, w, h),
			load: (dataUrl) => {
				const img = new Image();
				img.onload = () => ctx.drawImage(img, 0, 0, w, h);
				img.src = dataUrl;
			},
			destroy: () => {
				canvas.removeEventListener("mousedown", start);
				canvas.removeEventListener("mousemove", move);
				canvas.removeEventListener("mouseup", end);
				canvas.removeEventListener("mouseleave", end);
				canvas.removeEventListener("touchstart", start);
				canvas.removeEventListener("touchmove", move);
				canvas.removeEventListener("touchend", end);
			},
		};
	}

	/** Rating points cannot exceed the row weightage. */
	clamp_rating($input) {
		if (!$input || !$input.length) return;
		const $tr = $input.closest("tr[data-idx]");
		const idx = cint($tr.data("idx"));
		const weight = flt((this.doc?.goals || [])[idx]?.per_weightage);
		let val = flt($input.val());
		if (val < 0) val = 0;
		if (weight && val > weight) {
			val = weight;
			$input.val(val);
			frappe.show_alert({
				message: __("Rating cannot exceed weightage ({0})", [weight]),
				indicator: "orange",
			});
		}
		$input.toggleClass("paf-rating-over", false);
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
			if (/^PDP-/i.test(docname)) {
				this.fetch_pdp({ docname });
			} else {
				this.fetch_form({ docname });
			}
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
				status_filter: this.tab === "pdp" ? "All" : this.status_filter,
				search: this.search,
			},
			freeze: true,
			freeze_message: __("Loading portal..."),
			callback: (r) => {
				this.portal = r.message;
				this.mode = "portal";
				this.doc = null;
				this.pdp_doc = null;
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
			Draft: "orange",
			Pending: "orange",
			"Not Started": "gray",
			Cancelled: "red",
		};
		const color = map[status] || "gray";
		return `<span class="indicator-pill ${color} paf-badge">${this.esc(status)}</span>`;
	}

	tabs_html() {
		const p = this.portal || {};
		const pc = p.pdp_counts || {};
		const pdp_done = pc.completed || 0;
		const pdp_total = (pc.completed || 0) + (pc.in_progress || 0) + (pc.draft || 0) + (pc.not_started || 0);
		return `
			<div class="paf-tabs">
				<button type="button" class="paf-tab ${this.tab === "appraisals" ? "active" : ""}" data-tab="appraisals">
					${__("Performance Appraisals")}
				</button>
				<button type="button" class="paf-tab ${this.tab === "pdp" ? "active" : ""}" data-tab="pdp">
					${__("Personal Development Plans")}
					<span class="paf-tab-count">${this.esc(pdp_done)}/${this.esc(pdp_total)}</span>
				</button>
			</div>`;
	}

	category_code(category) {
		return (
			{
				"Admin/Support": "F07.1",
				"Instructor/Inspector/Consultant": "F07.2",
				Management: "F07.3",
			}[category] || ""
		);
	}

	render_portal_pdp() {
		const p = this.portal || {};
		const pc = p.pdp_counts || {};
		const rows_all = p.rows || [];
		const total = (pc.completed || 0) + (pc.in_progress || 0) + (pc.draft || 0) + (pc.not_started || 0);
		const pct = total ? Math.round(((pc.completed || 0) / total) * 1000) / 10 : 0;
		const filter = this.pdp_filter;
		const badge = (st) => this.status_badge(st === "Not Started" ? "Not Started" : st);

		const cards = [
			{ key: "All", label: __("Employees"), value: total, sub: `${pct}% ${__("complete")}` },
			{ key: "Completed", label: __("Completed"), value: pc.completed || 0, sub: __("All 3 signed") },
			{ key: "In Progress", label: __("In Progress"), value: pc.in_progress || 0, sub: __("Partly signed") },
			{ key: "Draft", label: __("Draft"), value: pc.draft || 0, sub: __("Created, unsigned") },
			{ key: "Not Started", label: __("Not Started"), value: pc.not_started || 0, sub: __("No PDP yet") },
		]
			.map(
				(c) => `
			<button type="button" class="paf-stat-card paf-pdp-card ${filter === c.key ? "active" : ""}" data-status="${this.esc(c.key)}">
				<div class="paf-stat-value">${this.esc(c.value)}</div>
				<div class="paf-stat-label">${this.esc(c.label)}</div>
				<div class="paf-stat-sub">${this.esc(c.sub)}</div>
			</button>`
			)
			.join("");

		const search = (this.search || "").toLowerCase();
		const rows = rows_all.filter((r) => {
			if (filter !== "All" && r.pdp_status !== filter) return false;
			if (!search) return true;
			return [r.employee_name, r.employee, r.department, r.designation, r.line_manager]
				.join(" ")
				.toLowerCase()
				.includes(search);
		});

		const body = rows.length
			? rows
					.map(
						(r) => `
				<tr>
					<td><div class="paf-emp-name">${this.esc(r.employee_name)}</div>
						<div class="paf-emp-id text-muted">${this.esc(r.employee)}</div></td>
					<td>${this.esc(r.department || "—")}</td>
					<td>${this.esc(r.designation || "—")}</td>
					<td>${this.esc(r.pdp || "—")}</td>
					<td>${badge(r.pdp_status)}</td>
					<td>${this.esc(r.line_manager || "—")}</td>
					<td>
						<button class="btn btn-default btn-xs paf-open-pdp-row"
							data-pdp="${this.esc(r.pdp || "")}" data-employee="${this.esc(r.employee)}">
							${r.pdp ? __("Open") : __("Start")}</button>
					</td>
				</tr>`
					)
					.join("")
			: `<tr><td colspan="7" class="text-center text-muted p-4">${__("No employees match this view.")}</td></tr>`;

		this.$root.html(`
			<div class="paf-portal">
				<div class="paf-portal-head">
					<div>
						<h3>${__("Personal Development Plans")}</h3>
						<p class="text-muted">${this.esc(p.year || "")} · NUTC-P22-F17 - Rev. 0 - 2026</p>
					</div>
				</div>
				${this.tabs_html()}
				<div class="paf-stats paf-stats-5">${cards}</div>
				<div class="paf-progress-wrap">
					<div class="paf-progress-label">
						<span>${__("PDP completion")}</span>
						<strong>${this.esc(pct)}%</strong>
						<span class="text-muted">(${this.esc(pc.completed || 0)} / ${this.esc(total)})</span>
					</div>
					<div class="paf-progress-bar"><div class="paf-progress-fill" style="width:${this.esc(pct)}%"></div></div>
				</div>
				<div class="paf-filters">
					<input type="search" class="form-control paf-search" placeholder="${__(
						"Search employee, department, line manager..."
					)}" value="${this.esc(this.search)}">
				</div>
				<p class="paf-scope-note">${__(
					"PDP is mandatory for all employees. Progress is reviewed mid-year and at the next appraisal."
				)}</p>
				<div class="paf-table-wrap">
					<table class="table table-bordered paf-list-table">
						<thead><tr>
							<th>${__("Employee")}</th><th>${__("Department")}</th><th>${__("Designation")}</th>
							<th>${__("PDP No.")}</th><th>${__("Status")}</th><th>${__("Line Manager")}</th><th></th>
						</tr></thead>
						<tbody>${body}</tbody>
					</table>
				</div>
			</div>
		`);
	}

	render_portal() {
		if (this.tab === "pdp") {
			this.render_portal_pdp();
			return;
		}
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
						<td><span class="paf-formcode" title="${this.esc(row.category || "")}">${this.esc(
							this.category_code(row.category)
						)}</span></td>
						<td>${this.status_badge(row.status)}</td>
						<td class="text-center">${
							row.score_percentage != null && row.status !== "Not Started"
								? this.esc(Number(row.score_percentage).toFixed(1)) + "%"
								: "—"
						}</td>
						<td class="text-center">${
							row.employee_signed
								? `<span class="indicator-pill green paf-badge">${__("Signed")}</span>`
								: `<span class="indicator-pill gray paf-badge">${__("—")}</span>`
						}</td>
						<td class="text-center">${
							row.gm_signed
								? `<span class="indicator-pill green paf-badge">${__("Signed")}</span>`
								: `<span class="indicator-pill gray paf-badge">${__("—")}</span>`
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
			: `<tr><td colspan="12" class="text-center text-muted p-4">${__(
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

				${this.tabs_html()}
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
								<th>${__("Form")}</th>
								<th>${__("Status")}</th>
								<th>${__("Score")}</th>
								<th>${__("Emp. Sign")}</th>
								<th>${__("GM Sign")}</th>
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
				this.mode = "appraisal";
				this.make_form_actions();
				this.render_form();
				if (this.doc?.name) {
					frappe.set_route("performance-appraisal-form", this.doc.name);
				}
			},
		});
	}

	row_points(row) {
		const weight = flt(row.per_weightage);
		if (row.score === "" || row.score == null) return "";
		let points;
		if (row.points != null && row.points !== "") {
			points = flt(row.points);
		} else if (weight && flt(row.score) > 5) {
			points = Math.min(flt(row.score), weight);
		} else if (weight) {
			points = flt((flt(row.score) / 5) * weight, 2);
		} else {
			points = flt(row.score);
		}
		if (weight && points > weight) points = weight;
		if (points < 0) points = 0;
		return points;
	}

	select_html(field, value, options, enabled, cls = "paf-field") {
		const opts = ["", ...options]
			.map(
				(o) =>
					`<option value="${this.esc(o)}" ${o === (value || "") ? "selected" : ""}>${this.esc(o)}</option>`
			)
			.join("");
		return `<select class="${cls}" data-field="${this.esc(field)}" ${enabled ? "" : "disabled"}>${opts}</select>`;
	}

	/** Switch F07.1 / F07.2 / F07.3: swap competencies and weightages, keeping ratings given so far. */
	change_category(category) {
		const d = this.doc;
		const cfg = d?.categories?.[category];
		if (!cfg) return;
		const current = this.collect_data();
		const prev = {};
		(current.goals || []).forEach((g) => (prev[g.kra] = g));
		d.goals = cfg.competencies.map((c) => ({
			kra: c.kra,
			group: c.group,
			description: c.description,
			per_weightage: c.per_weightage,
			score: prev[c.kra] ? (flt(prev[c.kra].score) ? prev[c.kra].score : "") : "",
			custom_remarks: prev[c.kra]?.custom_remarks || "",
		}));
		Object.keys(current).forEach((k) => {
			if (!["goals", "categories", "group_order", "access", "rating_bands"].includes(k)) d[k] = current[k];
		});
		d.category = category;
		d.form_ref = cfg.form_ref;
		d.form_title = cfg.title;
		d.appraisal_template = cfg.template;
		this.render_form();
	}

	render_form() {
		const d = this.doc || {};
		const access = d.access || {};
		const submitted = cint(d.docstatus) === 1;
		const can_edit_scores = !submitted && !!access.can_edit;
		const can_edit_notes = !submitted && !!(access.can_edit || access.is_employee);
		const can_edit_gm = !submitted && !!access.can_edit_gm;
		const ro = (flag) => (flag ? "" : "readonly");
		const dis = (flag) => (flag ? "" : "disabled");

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

		const groups = d.group_order || [];
		const goals = d.goals || [];
		const goal_rows = groups
			.map((group) => {
				const rows = goals
					.map((row, idx) => ({ row, idx }))
					.filter((x) => (x.row.group || groups[groups.length - 1]) === group);
				if (!rows.length) return "";
				const body = rows
					.map(({ row, idx }) => {
						const weight = flt(row.per_weightage);
						const points = this.row_points(row);
						return `
				<tr data-idx="${idx}" data-group="${this.esc(group)}">
					<td class="paf-b">${this.esc(row.kra)}</td>
					<td class="paf-desc">${this.esc(row.description)}</td>
					<td class="paf-c paf-weight">${this.esc(weight)}</td>
					<td class="paf-c">
						<input type="number" min="0" max="${this.esc(weight)}" step="0.5"
							class="paf-rating" data-field="score" data-weight="${this.esc(weight)}"
							value="${this.esc(points)}" ${dis(can_edit_scores)}
							placeholder="0-${this.esc(weight)}" title="${__("Max {0} (weightage)", [weight])}">
						<div class="paf-rating-hint">/ ${this.esc(weight)}</div>
					</td>
					<td>
						<textarea class="paf-remarks" data-field="custom_remarks" ${dis(can_edit_scores)}>${this.esc(
							row.custom_remarks || ""
						)}</textarea>
					</td>
				</tr>`;
					})
					.join("");
				return `
				<tr class="paf-group-row"><td colspan="5">${this.esc(group)}</td></tr>
				${body}
				<tr class="paf-subtotal" data-group="${this.esc(group)}">
					<td colspan="3" class="paf-r paf-b">${__("Score")}:</td>
					<td class="paf-c paf-b paf-group-score" data-group="${this.esc(group)}"></td>
					<td></td>
				</tr>`;
			})
			.join("");

		const role_bits = [];
		if (access.is_employee) role_bits.push(__("Employee"));
		if (access.is_appraiser) role_bits.push(__("Appraiser"));
		if (access.is_line_manager) role_bits.push(__("Line Manager"));
		if (access.is_gm) role_bits.push(__("GM"));
		if (access.is_hr) role_bits.push(__("HR"));

		const status = submitted ? __("Submitted") : d.name ? __("Draft") : __("New");
		const band_class = this.band_class(d.custom_performance_band);
		const category_options = Object.keys(d.categories || {})
			.map(
				(c) =>
					`<option value="${this.esc(c)}" ${c === d.category ? "selected" : ""}>${this.esc(
						(d.categories[c].code || "") + " — " + c
					)}</option>`
			)
			.join("");
		const band_chks = (d.rating_bands || [])
			.map(
				(b) =>
					`<span class="paf-chk" data-band="${this.esc(b.rating)}"><span class="paf-box">☐</span> ${this.esc(
						b.rating
					)}</span>`
			)
			.join("");
		const gm_name = d.custom_gm_name || (can_edit_gm ? frappe.session.user_fullname || "" : "");

		this.$root.html(`
			<div class="paf-toolbar-note">
				<button type="button" class="btn btn-sm paf-back-btn">${__(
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
					<div class="paf-title">${this.esc(d.form_title || "PERFORMANCE APPRAISAL FORM")}</div>
					<p class="paf-score-help">${__(
						"Rate each competency from 0 up to its Weight %. Ratings cannot exceed weightage. Total = overall score out of 100."
					)}</p>

					<div class="paf-section">SECTION I : APPRAISAL INFORMATION</div>
					<table class="paf-table">
						<tr>
							<td width="30%">
								<span class="paf-b">Appraisee Name:</span><br>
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
									value="${this.esc(d.custom_appraiser_name)}" ${ro(can_edit_scores)}>
							</td>
							<td width="20%">
								<span class="paf-b">Emp. No.:</span><br>
								<input type="text" class="paf-field" data-field="custom_appraiser"
									value="${this.esc(d.custom_appraiser)}" ${ro(can_edit_scores)}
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
									value="${this.esc(d.custom_line_manager)}" ${ro(can_edit_scores)}>
							</td>
						</tr>
						<tr>
							<td colspan="2">
								<span class="paf-b">Division:</span>
								<input type="text" class="paf-field" data-field="custom_division"
									value="${this.esc(d.custom_division)}" ${ro(can_edit_scores)}>
							</td>
							<td colspan="2">
								<span class="paf-b">Form:</span>
								<select class="paf-category" ${dis(can_edit_scores)}>${category_options}</select>
							</td>
						</tr>
						<tr>
							<td colspan="4">
								<span class="paf-b">Appraisal Year:</span>
								<input type="text" class="paf-field" data-field="custom_appraisal_year"
									value="${this.esc(d.custom_appraisal_year)}" ${ro(can_edit_scores)}>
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

					<div class="paf-section">SECTION III : PERFORMANCE EVALUATION</div>
					<table class="paf-table paf-goals-table">
						<tr>
							<th width="17%">COMPETENCY</th>
							<th width="35%">DESCRIPTION</th>
							<th width="9%">WEIGHT %</th>
							<th width="12%">RTG</th>
							<th width="27%">REMARKS</th>
						</tr>
						${goal_rows}
					</table>

					<div class="paf-section">SECTION IV : TOTAL SCORE &amp; FINAL RATING</div>
					<table class="paf-table">
						<tr>
							<td width="22%" class="paf-b">TOTAL SCORE:</td>
							<td>
								<span class="paf-overall ${band_class}">
									<strong class="paf-pct">${this.esc(
										d.custom_score_percentage ? Number(d.custom_score_percentage).toFixed(1) : ""
									)}</strong> / 100
									<span class="paf-points-total text-muted"></span>
								</span>
							</td>
						</tr>
						<tr>
							<td class="paf-b">FINAL RATING:</td>
							<td class="paf-final-rating">${band_chks}</td>
						</tr>
					</table>

					<div class="paf-section">SECTION V : PROFESSIONAL DEVELOPMENT (PDP LINKAGE)</div>
					<table class="paf-table">
						<tr>
							<td width="30%" class="paf-b">Mandatory PDP Required?</td>
							<td>
								<div class="paf-inline">
									${this.select_html("custom_pdp_required", d.custom_pdp_required, ["Yes", "No"], can_edit_scores)}
									${
										d.name || d.employee
											? `<button type="button" class="btn btn-xs btn-default paf-open-pdp">${__(
													"Open / Create PDP (F17)"
											  )}</button>`
											: ""
									}
								</div>
							</td>
						</tr>
					</table>

					<div class="paf-section">SECTION VI : COMMENTS</div>
					<table class="paf-table">
						<tr>
							<td>
								<span class="paf-b">APPRAISEE COMMENTS</span>
								<textarea class="paf-field" data-field="custom_appraisee_comments"
									${dis(can_edit_notes)}>${this.esc(d.custom_appraisee_comments || "")}</textarea>
							</td>
						</tr>
						<tr>
							<td>
								<span class="paf-b">APPRAISER COMMENTS</span>
								<textarea class="paf-field" data-field="custom_appraiser_comments"
									${dis(can_edit_scores)}>${this.esc(d.custom_appraiser_comments || d.remarks || "")}</textarea>
							</td>
						</tr>
					</table>

					<div class="paf-section">SECTION VII : APPROVAL</div>
					<table class="paf-table paf-sign-table">
						<tr>
							<th width="18%"></th>
							<th width="32%">NAME</th>
							<th width="32%">SIGNATURE</th>
							<th width="18%">DATE</th>
						</tr>
						<tr>
							<td class="paf-b">APPRAISEE</td>
							<td>${this.esc(d.employee_name)}</td>
							<td>${this.signature_cell(
								"employee",
								d.custom_employee_signature,
								!!access.can_sign_employee && !submitted,
								d.custom_employee_signed_on
							)}</td>
							<td class="paf-c">${this.esc(d.custom_employee_signed_on || "")}</td>
						</tr>
						<tr>
							<td class="paf-b">APPRAISER</td>
							<td>
								<input type="text" class="paf-field" data-field="custom_appraiser_name"
									value="${this.esc(d.custom_appraiser_name)}" ${ro(can_edit_scores)}>
								<input type="hidden" class="paf-field" data-field="custom_appraiser"
									value="${this.esc(d.custom_appraiser)}">
							</td>
							<td>${this.signature_cell(
								"appraiser",
								d.custom_appraiser_signature,
								!!access.can_sign_appraiser && !submitted,
								d.custom_appraiser_signed_on
							)}</td>
							<td class="paf-c">${this.esc(d.custom_appraiser_signed_on || "")}</td>
						</tr>
						<tr>
							<td class="paf-b">LINE MANAGER</td>
							<td>
								<input type="text" class="paf-field" data-field="custom_line_manager_name"
									value="${this.esc(d.custom_line_manager_name)}" ${ro(can_edit_scores)}>
								<input type="hidden" class="paf-field" data-field="custom_line_manager"
									value="${this.esc(d.custom_line_manager)}">
							</td>
							<td>${this.signature_cell(
								"line_manager",
								d.custom_line_manager_signature,
								!!access.can_sign_line_manager && !submitted,
								d.custom_line_manager_signed_on
							)}</td>
							<td class="paf-c">${this.esc(d.custom_line_manager_signed_on || "")}</td>
						</tr>
					</table>

					<div class="paf-section paf-section-gm">IX : GM REVIEW &amp; APPROVAL</div>
					<table class="paf-table paf-gm-table">
						<tr><th width="32%">Item</th><th>GM Comments</th></tr>
						<tr>
							<td class="paf-b">Overall Performance Assessment</td>
							<td><textarea class="paf-field" data-field="custom_gm_overall_assessment"
								${dis(can_edit_gm)}>${this.esc(d.custom_gm_overall_assessment || "")}</textarea></td>
						</tr>
						<tr>
							<td class="paf-b">Alignment with Numero Uno Values &amp; Culture</td>
							<td><textarea class="paf-field" data-field="custom_gm_values_alignment"
								${dis(can_edit_gm)}>${this.esc(d.custom_gm_values_alignment || "")}</textarea></td>
						</tr>
						<tr><th colspan="2" class="paf-left">GM Decision &amp; Direction</th></tr>
						<tr>
							<td class="paf-b">Salary Review Recommendation</td>
							<td>${this.select_html("custom_gm_salary_review", d.custom_gm_salary_review, ["Yes", "No", "As per Policy"], can_edit_gm)}</td>
						</tr>
						<tr>
							<td class="paf-b">Bonus / Incentive / Gift</td>
							<td>${this.select_html("custom_gm_bonus", d.custom_gm_bonus, ["Yes", "No", "As per Policy"], can_edit_gm)}</td>
						</tr>
						<tr>
							<td class="paf-b">Promotion / Role Expansion</td>
							<td>${this.select_html("custom_gm_promotion", d.custom_gm_promotion, ["Yes", "No", "Future Consideration"], can_edit_gm)}</td>
						</tr>
						<tr>
							<td class="paf-b">PDP Approved</td>
							<td>${this.select_html("custom_gm_pdp_approved", d.custom_gm_pdp_approved, ["Yes", "Revise", "Not Required"], can_edit_gm)}</td>
						</tr>
						<tr>
							<td class="paf-b">Special Notes / Directives</td>
							<td><textarea class="paf-field" data-field="custom_gm_notes"
								${dis(can_edit_gm)}>${this.esc(d.custom_gm_notes || "")}</textarea></td>
						</tr>
					</table>
					<table class="paf-table paf-sign-table">
						<tr><th colspan="3" class="paf-left">GM Approval</th></tr>
						<tr><th width="34%">Name</th><th width="44%">Signature</th><th width="22%">Date</th></tr>
						<tr>
							<td><input type="text" class="paf-field" data-field="custom_gm_name"
								value="${this.esc(gm_name)}" ${ro(can_edit_gm)}></td>
							<td>${this.signature_cell(
								"gm",
								d.custom_gm_signature,
								!!access.can_sign_gm && !submitted,
								d.custom_gm_signed_on
							)}</td>
							<td class="paf-c">${this.esc(d.custom_gm_signed_on || "")}</td>
						</tr>
					</table>

					${
						access.is_employee
							? `<p class="paf-employee-note">${__(
									"You can view your appraisal, add your comments and sign in the Appraisee row. Ratings are filled by your manager (Appraiser)."
							  )}</p>`
							: ""
					}

					<div class="paf-foot">${this.esc(d.form_ref || "")}</div>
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
		this.$root.find(".paf-sig-value").each((_, el) => {
			const $el = $(el);
			const field = $el.data("field");
			if (field) d[field] = $el.val() || "";
		});
		const $cat = this.$root.find(".paf-category");
		if ($cat.length) d.category = $cat.val();

		const goals = [];
		this.$root.find(".paf-goals-table tr[data-idx]").each((_, tr) => {
			const $tr = $(tr);
			const idx = cint($tr.data("idx"));
			const base = (this.doc.goals || [])[idx] || {};
			const weight = flt(base.per_weightage);
			const raw = $tr.find(".paf-rating").val();
			let points = flt(raw);
			if (points < 0) points = 0;
			if (weight && points > weight) points = weight;
			// HRMS Appraisal Goal.score is 0–5; convert points → stars
			const score_0_to_5 = weight ? flt((points / weight) * 5, 3) : 0;
			goals.push({
				kra: base.kra,
				group: base.group,
				description: base.description,
				per_weightage: weight,
				points: points,
				score: score_0_to_5,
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

	band_class(band) {
		const map = {
			Outstanding: "band-outstanding",
			Exceeding: "band-exceeding",
			Proficient: "band-proficient",
			Inconsistent: "band-inconsistent",
			Unsatisfactory: "band-unsatisfactory",
		};
		return map[band] || "";
	}

	recalc_totals() {
		let points_total = 0;
		let weight_total = 0;
		const group_points = {};
		this.$root.find(".paf-goals-table tr[data-idx]").each((_, tr) => {
			const $tr = $(tr);
			const $input = $tr.find(".paf-rating");
			this.clamp_rating($input);
			const idx = cint($tr.data("idx"));
			const weight = flt((this.doc?.goals || [])[idx]?.per_weightage);
			const points = flt($input.val());
			const group = $tr.attr("data-group");
			group_points[group] = (group_points[group] || 0) + points;
			points_total += points;
			weight_total += weight;
		});
		this.$root.find(".paf-group-score").each((_, td) => {
			const g = $(td).attr("data-group");
			const v = group_points[g];
			$(td).text(v ? flt(v, 2) : "");
		});
		const pct = flt(points_total, 2);
		const band = this.band_for(pct);
		this.$root.find(".paf-pct").text(pct ? pct.toFixed(1) : "");
		this.$root.find(".paf-band").text(band);
		this.$root
			.find(".paf-overall")
			.removeClass("band-outstanding band-exceeding band-proficient band-inconsistent band-unsatisfactory")
			.addClass(this.band_class(band));
		this.$root.find(".paf-final-rating .paf-chk").each((_, el) => {
			const on = $(el).data("band") === band;
			$(el).toggleClass("on", on).find(".paf-box").text(on ? "☑" : "☐");
		});
		this.$root
			.find(".paf-points-total")
			.text(weight_total ? ` (${pct.toFixed(1)} / ${weight_total})` : "");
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

	/* ------------------------------------------------------------------ */
	/* Personal Development Plan (NUTC-P22-F17)                            */
	/* ------------------------------------------------------------------ */

	fetch_pdp(args) {
		frappe.call({
			method: "numerouno.numerouno.page.performance_appraisal_form.pdp.get_pdp_form",
			args: args,
			freeze: true,
			freeze_message: __("Loading PDP..."),
			callback: (r) => {
				this.pdp_doc = r.message;
				this.doc = null;
				this.mode = "pdp";
				this.make_pdp_actions();
				this.render_pdp();
				if (this.pdp_doc?.name) {
					frappe.set_route("performance-appraisal-form", this.pdp_doc.name);
				}
			},
		});
	}

	pdp_row_html(table, row, editable) {
		const e = (v) => this.esc(v);
		const dis = editable ? "" : "disabled";
		const d = this.pdp_doc || {};
		const del = editable
			? `<td class="paf-del-cell"><button type="button" class="btn btn-xs btn-default paf-del-row" title="${__(
					"Remove row"
			  )}">&times;</button></td>`
			: "<td></td>";
		if (table === "objectives") {
			return `<tr>
				<td><textarea data-k="objective" ${dis}>${e(row.objective)}</textarea></td>
				<td>${this.select_html("method", row.method, d.methods || [], editable, "paf-pdp-cell")}</td>
				<td><input type="date" data-k="target_date" value="${e(row.target_date)}" ${dis}></td>
				<td><textarea data-k="success_indicator" ${dis}>${e(row.success_indicator)}</textarea></td>
				${del}</tr>`;
		}
		if (table === "training_plan") {
			return `<tr>
				<td><input type="text" data-k="course" value="${e(row.course)}" ${dis}></td>
				<td>${this.select_html("priority", row.priority, d.priorities || [], editable, "paf-pdp-cell")}</td>
				<td><input type="text" data-k="planned_period" value="${e(row.planned_period)}" ${dis}
					placeholder="${__("e.g. Q2 2026")}"></td>
				<td>${this.select_html("linked_to_role", row.linked_to_role, ["Yes", "No"], editable, "paf-pdp-cell")}</td>
				${del}</tr>`;
		}
		return `<tr>
			<td><textarea data-k="assignment" ${dis}>${e(row.assignment)}</textarea></td>
			<td><textarea data-k="learning_outcome" ${dis}>${e(row.learning_outcome)}</textarea></td>
			<td><input type="text" data-k="timeline" value="${e(row.timeline)}" ${dis}></td>
			${del}</tr>`;
	}

	render_pdp() {
		const d = this.pdp_doc || {};
		const access = d.access || {};
		const editable = !!access.can_edit;
		const ro = editable ? "" : "readonly";
		const dis = editable ? "" : "disabled";
		const review_ok = !!access.can_edit_review;
		const e = (v) => this.esc(v);

		const fill = (rows, min) => {
			const out = [...(rows || [])];
			while (editable && out.length < min) out.push({});
			return out;
		};
		const table_block = (key, heads, rows, min) => `
			<table class="paf-table paf-pdp-table">
				<thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}<th width="4%"></th></tr></thead>
				<tbody data-table="${key}">
					${fill(rows, min)
						.map((r) => this.pdp_row_html(key, r, editable))
						.join("")}
				</tbody>
			</table>
			${
				editable
					? `<button type="button" class="btn btn-xs btn-default paf-add-row" data-table="${key}">+ ${__(
							"Add row"
					  )}</button>`
					: ""
			}`;

		const sig = (role, label, name_html, signed_field, can_sign) => `
			<tr>
				<td class="paf-b">${label}</td>
				<td>${name_html}</td>
				<td>${this.signature_cell(role, d[`${role}_signature`], !!can_sign, d[`${role}_signed_on`], "")}</td>
				<td class="paf-c">${e(d[signed_field] || "")}</td>
			</tr>`;

		const status_color = { Completed: "green", "In Progress": "blue", Draft: "orange" }[d.status] || "gray";

		this.$root.html(`
			<div class="paf-toolbar-note">
				<button type="button" class="btn btn-sm paf-back-btn">${__(
					"← Portal"
				)}</button>
				${__("Personal Development Plan")} —
				<strong>${e(d.name || __("unsaved"))}</strong>
				<span class="indicator-pill ${status_color} paf-badge">${e(d.status || "Draft")}</span>
				· ${e(d.form_ref || "")}
			</div>
			<div class="paf-doc-wrap">
				<div class="paf-doc">
					<div class="paf-title paf-title-pdp">PERSONAL DEVELOPMENT PLAN (PDP)</div>

					<div class="paf-section">Section 1: Employee Information</div>
					<table class="paf-table">
						<tr><th width="30%">Item</th><th>Details</th></tr>
						<tr><td class="paf-b">Employee Name</td><td>${e(d.employee_name)}
							<input type="hidden" class="paf-pdp-field" data-field="employee" value="${e(d.employee)}"></td></tr>
						<tr><td class="paf-b">Employee No.</td><td>${e(d.employee)}</td></tr>
						<tr><td class="paf-b">Position / Role Category</td><td>
							${this.select_html("role_category", d.role_category, ["Admin", "Instructor", "Management"], editable, "paf-pdp-field")}
						</td></tr>
						<tr><td class="paf-b">Department</td><td>
							<input type="text" class="paf-pdp-field" data-field="department" value="${e(d.department)}" ${ro}></td></tr>
						<tr><td class="paf-b">Appraisal Year</td><td>${e(d.appraisal_year)}
							<input type="hidden" class="paf-pdp-field" data-field="appraisal_year" value="${e(d.appraisal_year)}"></td></tr>
						<tr><td class="paf-b">Line Manager</td><td>${e(d.line_manager_name || d.line_manager || "—")}</td></tr>
					</table>

					<div class="paf-section">Section 2: Development Focus (Based on Appraisal Outcome)</div>
					<table class="paf-table">
						<tr><td width="30%" class="paf-b">Key Strengths to capitalize on</td>
							<td><textarea class="paf-pdp-field" data-field="key_strengths" ${dis}>${e(d.key_strengths)}</textarea></td></tr>
						<tr><td class="paf-b">Development Areas Identified<br>
							<span class="text-muted">(Skills, knowledge, or behaviors requiring improvement)</span></td>
							<td><textarea class="paf-pdp-field" data-field="development_areas" ${dis}>${e(d.development_areas)}</textarea></td></tr>
					</table>

					<div class="paf-section">Section 3: Development Objectives (Next 12 Months)</div>
					<p class="paf-score-help">Objectives must be SMART – Specific, Measurable, Achievable, Relevant, Time-bound</p>
					${table_block(
						"objectives",
						["Development Objective", "Development Method", "Target Date", "Success Indicator"],
						d.objectives,
						2
					)}

					<div class="paf-section">Section 4: Training &amp; Certification Plan</div>
					${table_block(
						"training_plan",
						["Course / Certification", "Priority", "Planned Period", "Linked to Role"],
						d.training_plan,
						4
					)}

					<div class="paf-section">Section 5: On-the-Job &amp; Stretch Assignments</div>
					${table_block(
						"assignments",
						["Assignment / Project", "Expected Learning Outcome", "Timeline"],
						d.assignments,
						1
					)}

					<div class="paf-section">Section 6: Support Required</div>
					<table class="paf-table">
						<tr><th width="30%">Support Type</th><th>Details</th></tr>
						<tr><td class="paf-b">Manager / Mentor Support</td><td>
							<textarea class="paf-pdp-field" data-field="support_manager" ${dis}>${e(d.support_manager)}</textarea></td></tr>
						<tr><td class="paf-b">Training Budget / Resources</td><td>
							<textarea class="paf-pdp-field" data-field="support_budget" ${dis}>${e(d.support_budget)}</textarea></td></tr>
						<tr><td class="paf-b">Tools / Exposure Required</td><td>
							<textarea class="paf-pdp-field" data-field="support_tools" ${dis}>${e(d.support_tools)}</textarea></td></tr>
					</table>

					<div class="paf-section">Mid-Year Review</div>
					<table class="paf-table">
						<tr><td width="30%" class="paf-b">Progress review (mid-year)</td><td>
							<textarea class="paf-pdp-field" data-field="midyear_review" ${review_ok ? "" : "disabled"}>${e(
								d.midyear_review
							)}</textarea>
							<div style="margin-top:6px"><span class="paf-b">${__("Review date")}:</span>
							<input type="date" class="paf-pdp-field paf-date" data-field="midyear_review_date"
								value="${e(d.midyear_review_date)}" ${review_ok ? "" : "disabled"}></div>
						</td></tr>
					</table>

					<div class="paf-section">Section 7: Review &amp; Commitment</div>
					<table class="paf-table paf-sign-table">
						<tr><th width="18%">Item</th><th width="30%">Name</th><th width="34%">Signature</th><th width="18%">Date</th></tr>
						${sig("employee", "Employee", e(d.employee_name), "employee_signed_on", access.can_sign_employee)}
						${sig("line_manager", "Line Manager", e(d.line_manager_name || d.line_manager || ""), "line_manager_signed_on", access.can_sign_line_manager)}
						${sig(
							"hr",
							"HR",
							`<input type="text" class="paf-pdp-field" data-field="hr_name" value="${e(
								d.hr_name
							)}" ${access.can_sign_hr ? "" : "readonly"}>`,
							"hr_signed_on",
							access.can_sign_hr
						)}
					</table>

					<div class="paf-gov">
						<div class="paf-b">PDP Governance Notes</div>
						<ul>
							<li>PDP is mandatory for all employees,</li>
							<li>PDP progress is to be reviewed mid-yearly &amp; during next appraisal,</li>
							<li>PDP completion is a key input for training nomination, promotion, and instructor authorization.</li>
						</ul>
					</div>
					<div class="paf-foot">${e(d.form_ref || "")}</div>
				</div>
			</div>
		`);
	}

	collect_pdp() {
		const d = Object.assign({}, this.pdp_doc || {});
		this.$root.find(".paf-pdp-field").each((_, el) => {
			const $el = $(el);
			const field = $el.data("field");
			if (field) d[field] = $el.val();
		});
		this.$root.find(".paf-sig-value").each((_, el) => {
			const $el = $(el);
			const field = $el.data("field");
			if (field) d[field] = $el.val() || "";
		});
		["objectives", "training_plan", "assignments"].forEach((table) => {
			const rows = [];
			this.$root.find(`tbody[data-table="${table}"] tr`).each((_, tr) => {
				const row = {};
				$(tr)
					.find("[data-k], select[data-field]")
					.each((__, el) => {
						const $el = $(el);
						const key = $el.data("k") || $el.data("field");
						row[key] = $el.val();
					});
				rows.push(row);
			});
			d[table] = rows;
		});
		return d;
	}

	save_pdp() {
		if (this.saving) return;
		const data = this.collect_pdp();
		this.saving = true;
		frappe.call({
			method: "numerouno.numerouno.page.performance_appraisal_form.pdp.save_pdp",
			args: { data },
			freeze: true,
			freeze_message: __("Saving..."),
			callback: (r) => {
				this.pdp_doc = r.message;
				frappe.show_alert({ message: __("Saved {0}", [this.pdp_doc.name]), indicator: "green" });
				this.make_pdp_actions();
				this.render_pdp();
				frappe.set_route("performance-appraisal-form", this.pdp_doc.name);
			},
			always: () => {
				this.saving = false;
			},
		});
	}
};
