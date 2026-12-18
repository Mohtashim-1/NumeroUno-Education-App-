frappe.pages['instructor-portal'].on_page_load = function(wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Instructor Portal',
		single_column: true
	});

	try {
	_instructor_portal_boot(page);
	} catch (e) {
		console.error('[Instructor Portal] failed to boot', e);
		$(page.body).html(
			`<div class="msgprint" style="padding:24px;">
				<p><strong>Instructor Portal failed to load.</strong></p>
				<pre style="white-space:pre-wrap;">${frappe.utils.escape_html((e && (e.stack || e.message)) || String(e))}</pre>
			</div>`
		);
		frappe.msgprint({
			title: __('Instructor Portal Error'),
			indicator: 'red',
			message: __('Check the browser console for details.')
		});
	}
};

function _instructor_portal_boot(page) {
	var $body = $(`
		<style>
			@import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Archivo:wght@400;600&display=swap");

			.instructor-portal {
				--ink: #0f1c2d;
				--muted: #5f6b7a;
				--surface: #ffffff;
				--surface-muted: #f3f6f9;
				--accent: #ff7a3d;
				--accent-dark: #d85c24;
				--teal: #1a7f7a;
				font-family: "Archivo", "Space Grotesk", sans-serif;
				color: var(--ink);
				background:
					radial-gradient(1200px 500px at -10% -10%, #ffe9dd 0%, rgba(255, 233, 221, 0) 65%),
					radial-gradient(1000px 400px at 110% 0%, #d7f4f3 0%, rgba(215, 244, 243, 0) 60%),
					linear-gradient(180deg, #f5f4ef 0%, #eef2f6 60%, #f9fafb 100%);
				border-radius: 18px;
				padding: 28px;
				margin-top: 12px;
			}

			.instructor-hero {
				display: flex;
				flex-wrap: wrap;
				gap: 18px;
				justify-content: space-between;
				align-items: center;
				margin-bottom: 24px;
			}

			.instructor-hero h2 {
				font-family: "Space Grotesk", "Archivo", sans-serif;
				font-size: 28px;
				font-weight: 700;
				letter-spacing: -0.02em;
				margin: 0;
			}

			.instructor-hero p {
				margin: 6px 0 0;
				color: var(--muted);
				font-size: 14px;
			}

			.portal-metrics {
				display: grid;
				grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
				gap: 14px;
				flex: 1;
			}

			.metric-card {
				background: var(--surface);
				border-radius: 14px;
				padding: 14px 16px;
				box-shadow: 0 12px 28px rgba(15, 28, 45, 0.08);
			}

			.metric-card h5 {
				font-size: 12px;
				text-transform: uppercase;
				letter-spacing: 0.08em;
				color: var(--muted);
				margin: 0 0 8px;
			}

			.metric-card .value {
				font-family: "Space Grotesk", "Archivo", sans-serif;
				font-size: 22px;
				font-weight: 700;
				color: var(--ink);
			}

			.portal-grid {
				display: grid;
				grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
				gap: 20px;
			}

			.portal-filters {
				display: grid;
				grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
				gap: 12px;
				margin: 18px 0 6px;
				align-items: end;
			}

			.portal-filters .frappe-control {
				margin-bottom: 0;
			}

			.portal-filters .control-label {
				font-size: 12px;
				text-transform: uppercase;
				letter-spacing: 0.08em;
				color: var(--muted);
				margin-bottom: 6px;
			}

			.portal-filters .control-input,
			.portal-filters .form-control,
			.portal-filters .input-with-feedback {
				border-radius: 12px;
				border: 1px solid #e1e4e8;
				background: #ffffff;
				box-shadow: none;
			}

			.filter-actions {
				display: flex;
				flex-direction: column;
				align-self: end;
				gap: 6px;
			}

			.portal-filters .portal-btn {
				margin-top: 0;
			}

			.filter-actions .control-label {
				visibility: hidden;
				height: auto;
				margin-bottom: 6px;
				line-height: 1.2;
				overflow: hidden;
			}

			.filter-actions .control-input-wrapper {
				display: flex;
				align-items: center;
				min-height: 34px;
				justify-content: flex-start;
			}

			.filter-actions .portal-reset-btn {
				width: auto;
				min-width: 88px;
				height: 34px;
				padding: 0 16px;
			}

			.portal-reset-btn {
				background: linear-gradient(135deg, #f7f0e8 0%, #ffe6d5 100%);
				border: 1px solid #f2c3a8;
				color: #5a3a2b;
				box-shadow: 0 10px 20px rgba(216, 92, 36, 0.12);
				transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
			}

			.portal-reset-btn:hover {
				transform: translateY(-1px);
				box-shadow: 0 14px 26px rgba(216, 92, 36, 0.18);
				background: linear-gradient(135deg, #fff1e4 0%, #ffd8c2 100%);
			}

			.portal-reset-btn:active {
				transform: translateY(0);
				box-shadow: 0 8px 16px rgba(216, 92, 36, 0.12);
			}

			.portal-tabs {
				display: flex;
				gap: 10px;
				margin: 10px 0 18px;
				flex-wrap: wrap;
			}

			.portal-tab {
				border: 1px solid #e3e6ea;
				background: #ffffff;
				color: var(--ink);
				border-radius: 999px;
				padding: 8px 16px;
				font-size: 13px;
				font-weight: 600;
				cursor: pointer;
			}

			.portal-tab.active {
				background: var(--accent);
				border-color: var(--accent);
				color: #ffffff;
			}

			.portal-tab[hidden] {
				display: none !important;
			}

			.portal-section[hidden] {
				display: none;
			}

			.portal-panel {
				background: var(--surface);
				border-radius: 18px;
				box-shadow: 0 12px 30px rgba(15, 28, 45, 0.08);
				padding: 18px;
				display: flex;
				flex-direction: column;
				gap: 12px;
			}

			.panel-header {
				display: flex;
				align-items: center;
				justify-content: space-between;
				gap: 12px;
			}

			.panel-title {
				display: flex;
				align-items: center;
				gap: 12px;
			}

			.panel-title span {
				display: inline-flex;
				align-items: center;
				justify-content: center;
				width: 40px;
				height: 40px;
				border-radius: 12px;
				background: var(--surface-muted);
				color: var(--accent-dark);
				font-weight: 700;
				font-size: 16px;
			}

			.panel-title h3 {
				margin: 0;
				font-size: 18px;
				font-family: "Space Grotesk", "Archivo", sans-serif;
			}

			.panel-subtitle {
				margin: 4px 0 0;
				font-size: 13px;
				color: var(--muted);
			}

			.table {
				margin-bottom: 0;
				border-collapse: separate;
				border-spacing: 0 10px;
			}

			.table thead th {
				border: none;
				color: var(--muted);
				font-size: 12px;
				text-transform: uppercase;
				letter-spacing: 0.08em;
				padding: 0 12px 6px;
			}

			.table tbody tr {
				background: var(--surface-muted);
				box-shadow: 0 6px 20px rgba(15, 28, 45, 0.06);
				transition: transform 0.15s ease, box-shadow 0.15s ease;
			}

			.table tbody td {
				border: none;
				padding: 12px;
				vertical-align: middle;
			}

			.table tbody tr:hover {
				transform: translateY(-2px);
				box-shadow: 0 10px 24px rgba(15, 28, 45, 0.12);
			}

			.data-meta {
				font-size: 11px;
				color: var(--muted);
				margin-top: 4px;
			}

			.data-title {
				font-weight: 600;
			}

			.signature-inline {
				display: inline-flex;
				align-items: center;
				gap: 8px;
				color: var(--muted);
				font-size: 12px;
			}

			.table tbody tr td:first-child {
				border-radius: 12px 0 0 12px;
			}

			.table tbody tr td:last-child {
				border-radius: 0 12px 12px 0;
			}

			.signature-canvas {
				width: 160px;
				height: 64px;
				border: 1px dashed #d5a28a;
				border-radius: 10px;
				background: #fffdfb;
				display: block;
				touch-action: none;
				-webkit-touch-callout: none;
				-webkit-user-select: none;
				user-select: none;
			}

			.portal-btn {
				border: none;
				border-radius: 8px;
				padding: 6px 12px;
				margin-top: 16px;
				font-size: 12px;
				font-weight: 600;
				cursor: pointer;
			}

			.portal-btn-primary {
				background: var(--accent);
				color: #ffffff;
			}

			.portal-btn-ghost {
				background: #f2f3f5;
				color: var(--ink);
			}

			.quiz-actions {
				display: flex;
				align-items: center;
				gap: 8px;
				flex-wrap: wrap;
			}

			.quiz-actions .portal-btn {
				margin-top: 0;
			}

			.bulk-toolbar {
				display: flex;
				align-items: center;
				justify-content: flex-end;
				gap: 8px;
				flex-wrap: wrap;
				margin-bottom: 10px;
			}

			.bulk-student-table {
				width: 100%;
				border-collapse: separate;
				border-spacing: 0 8px;
			}

			.bulk-student-table th {
				font-size: 11px;
				text-transform: uppercase;
				letter-spacing: 0.08em;
				color: var(--muted);
				padding: 0 10px 4px;
			}

			.bulk-student-table td {
				background: var(--surface-muted);
				padding: 10px;
			}

			.bulk-student-table td:first-child {
				border-radius: 10px 0 0 10px;
			}

			.bulk-student-table td:last-child {
				border-radius: 0 10px 10px 0;
			}

			.status-pill {
				display: inline-flex;
				align-items: center;
				gap: 6px;
				border-radius: 999px;
				padding: 4px 10px;
				font-size: 12px;
				font-weight: 600;
				background: #e9f6f5;
				color: var(--teal);
			}

			.status-pill.absent {
				background: #ffe8e3;
				color: #b43c1b;
			}

			.status-pill.pending {
				background: #fff3d6;
				color: #8a5a00;
			}

			.status-pill.fail {
				background: #ffe4de;
				color: #b43c1b;
			}

			.status-pill.pass {
				background: #e0f2f1;
				color: #1d5450;
			}

			.signature {
				display: inline-flex;
				align-items: center;
				justify-content: center;
				width: 140px;
				height: 60px;
				background: #fff7f2;
				border-radius: 10px;
				border: 1px dashed #f4c1a5;
				overflow: hidden;
			}

			.signature img {
				max-width: 100%;
				max-height: 100%;
				object-fit: contain;
			}

			.empty-state {
				text-align: center;
				color: var(--muted);
				padding: 18px 0;
			}

			.sb-summary-cards {
				display: grid;
				grid-template-columns: repeat(4, minmax(120px, 1fr));
				gap: 12px;
				margin: 0 0 16px;
			}

			.sb-summary-card {
				background: var(--surface-muted);
				border: 1px solid var(--line);
				border-radius: 12px;
				padding: 12px 14px;
			}

			.sb-summary-label {
				display: block;
				font-size: 11px;
				text-transform: uppercase;
				letter-spacing: 0.08em;
				color: var(--muted);
				margin-bottom: 6px;
			}

			.sb-summary-card strong {
				font-size: 24px;
				line-height: 1;
				color: var(--ink);
			}

			.sb-summary-pending strong { color: #8a5a00; }
			.sb-summary-draft strong { color: #9a5b00; }
			.sb-summary-done strong { color: #1d5450; }

			@media (max-width: 768px) {
				.sb-summary-cards {
					grid-template-columns: repeat(2, minmax(120px, 1fr));
				}
			}

			@media (max-width: 768px) {
				.instructor-portal {
					padding: 18px;
				}

				.instructor-hero {
					flex-direction: column;
					align-items: flex-start;
				}
			}
		</style>

		<div class="instructor-portal">
			<div class="instructor-hero">
				<div>
					<h2>Welcome back, Instructor</h2>
					<p>Quick view of attendance and student card activity for your assigned groups.</p>
				</div>
				<div class="portal-metrics">
					<div class="metric-card">
						<h5>Total Attendance</h5>
						<div class="value" id="metric-attendance">0</div>
					</div>
					<div class="metric-card">
						<h5>Present Records</h5>
						<div class="value" id="metric-present">0</div>
					</div>
					<div class="metric-card">
						<h5>Student Cards</h5>
						<div class="value" id="metric-cards">0</div>
					</div>
				</div>
			</div>

			<div class="portal-filters">
				<div id="filter-instructor"></div>
				<div id="filter-course"></div>
				<div id="filter-student-group"></div>
				<div id="filter-student"></div>
				<div class="filter-actions">
					<label class="control-label">&nbsp;</label>
					<div class="control-input-wrapper">
						<button type="button" class="portal-btn portal-btn-ghost portal-reset-btn" id="portal-reset-filters">Reset</button>
					</div>
				</div>
			</div>

			<div class="portal-grid">
				<div class="portal-tabs">
					<button type="button" class="portal-tab active" data-target="attendance-section">Attendance</button>
					<button type="button" class="portal-tab" data-target="cards-section">Student Cards</button>
					<button type="button" class="portal-tab" data-target="quiz-section">Quiz Status</button>
					<button type="button" class="portal-tab" data-target="result-section">Result</button>
					<button type="button" class="portal-tab" data-target="certificate-confirm-section">Certificate Confirm</button>
					<button type="button" class="portal-tab" data-target="bulk-assessment-section">Bulk Assessment</button>
					<button type="button" class="portal-tab" data-target="resit-section">Resit</button>
					<button type="button" class="portal-tab" hidden data-form-flag="assessor_checklist" data-target="assessor-checklist-section">Course Assessor Checklist</button>
					<button type="button" class="portal-tab" hidden data-form-flag="safety_briefing" data-target="safety-briefing-section">Safety Briefing</button>
					<button type="button" class="portal-tab" data-target="lv-practical-section">LV Practical Assessment</button>
					<button type="button" class="portal-tab" data-target="off-road-practical-section">Off Road Practical Assessment</button>
					<button type="button" class="portal-tab" hidden data-form-flag="rospa" data-target="rospa-practical-section">ROSPA Practical Assessment</button>
					<button type="button" class="portal-tab" hidden data-form-flag="rospa" data-target="rospa-learning-outcome-section">ROSPA Learning Outcome</button>
					<button type="button" class="portal-tab" data-target="wms-pretest-section">WMS Pretest</button>
					<button type="button" class="portal-tab" data-target="adsd-pretest-section">ADSD Pretest</button>
				</div>
			</div>

			<div class="portal-section" id="attendance-section">
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>AT</span>
							<div>
								<h3>Student Attendance</h3>
								<p class="panel-subtitle">Attendance records ordered by date (newest to oldest).</p>
							</div>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Attendance</th>
									<th>Group</th>
									<th>Student</th>
									<th>Date</th>
									<th>Status</th>
									<th>Signature</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-attendance-body">
								<tr>
									<td colspan="7" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="cards-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>SC</span>
							<div>
								<h3>Student Cards</h3>
								<p class="panel-subtitle">Cards and signatures for your assigned students.</p>
							</div>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Card</th>
									<th>Group</th>
									<th>Student</th>
									<th>Signature</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-cards-body">
								<tr>
									<td colspan="5" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="quiz-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>QZ</span>
							<div>
								<h3>Quiz Status</h3>
								<p class="panel-subtitle">Pending, passed, and failed quiz attempts per student.</p>
							</div>
						</div>
						<div>
							<a class="portal-btn portal-btn-ghost" href="/public_quiz_3.html" target="_blank" rel="noopener">Open Public Quiz</a>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student</th>
									<th>Group</th>
									<th>Quiz</th>
									<th>Status</th>
									<th>Score</th>
									<th>Activity Date</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-quiz-body">
								<tr>
									<td colspan="7" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="result-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>RS</span>
							<div>
								<h3>Result</h3>
								<p class="panel-subtitle">Confirm each student here before Assessment Certificate can be printed.</p>
							</div>
						</div>
						<div class="quiz-actions">
							<button type="button" class="portal-btn portal-btn-primary" id="result-confirm-selected">Confirm Selected</button>
							<button type="button" class="portal-btn portal-btn-ghost" id="result-confirm-all-visible">Confirm All Visible</button>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th style="width:36px;"><input type="checkbox" id="result-select-all" title="Select all"></th>
									<th>Result</th>
									<th>Student</th>
									<th>Group</th>
									<th>Assessment Plan</th>
									<th>Score</th>
									<th>Grade</th>
									<th>Make / Model / Capacity</th>
									<th>Status</th>
									<th>Trainer Confirm</th>
									<th>Modified</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-result-body">
								<tr>
									<td colspan="12" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="certificate-confirm-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>CC</span>
							<div>
								<h3>Certificate Confirm</h3>
								<p class="panel-subtitle">Filter students, select rows, then confirm before Assessment Certificate printing.</p>
							</div>
						</div>
						<div class="quiz-actions">
							<button type="button" class="portal-btn portal-btn-primary" id="cert-confirm-selected">Confirm Selected</button>
							<button type="button" class="portal-btn portal-btn-ghost" id="cert-confirm-all-visible">Confirm All Visible</button>
						</div>
					</div>
					<div class="portal-filters" id="certificate-confirm-filters">
						<div id="filter-confirm-status"></div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th style="width:36px;"><input type="checkbox" id="cert-select-all" title="Select all"></th>
									<th>Result</th>
									<th>Student</th>
									<th>Group</th>
									<th>Course</th>
									<th>Grade</th>
									<th>Doc Status</th>
									<th>Trainer Confirm</th>
									<th>Confirmed On</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-certificate-confirm-body">
								<tr>
									<td colspan="10" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="bulk-assessment-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>BA</span>
							<div>
								<h3>Bulk Assessment</h3>
								<p class="panel-subtitle">Students assigned to courses where bulk result is enabled.</p>
							</div>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student</th>
									<th>Group</th>
									<th>Course</th>
									<th>Assessment Plan</th>
									<th>Existing Result</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-bulk-assessment-body">
								<tr>
									<td colspan="7" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="resit-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>RT</span>
							<div>
								<h3>Resit</h3>
								<p class="panel-subtitle">NYC reassessment checklists for students who need a retest.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary instructor-form-new-btn" data-form-key="resit">New Resit Checklist</button>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Checklist</th>
									<th>Student</th>
									<th>Group</th>
									<th>First Assessment</th>
									<th>Retest Status</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-resit-body">
								<tr><td colspan="7" class="empty-state">Loading...</td></tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="assessor-checklist-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>AC</span>
							<div>
								<h3>Course Assessor Checklist</h3>
								<p class="panel-subtitle">NUTC-P14-F01 course assessor checklists for your assigned student groups.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary instructor-form-new-btn" data-form-key="assessor_checklist">New Course Assessor Checklist</button>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Checklist</th>
									<th>Type</th>
									<th>Student Group</th>
									<th>Date</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-assessor-checklist-body">
								<tr><td colspan="6" class="empty-state">Loading...</td></tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="safety-briefing-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>SB</span>
							<div>
								<h3>Safety Briefing</h3>
								<p class="panel-subtitle">Student group checklist — see which briefings are done, draft, or still pending.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary" id="safety-briefing-new-btn">New Safety Briefing</button>
						</div>
					</div>
					<div class="sb-summary-cards" id="safety-briefing-summary">
						<div class="sb-summary-card">
							<span class="sb-summary-label">Total Groups</span>
							<strong id="sb-metric-total">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-pending">
							<span class="sb-summary-label">Pending</span>
							<strong id="sb-metric-pending">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-draft">
							<span class="sb-summary-label">Draft</span>
							<strong id="sb-metric-draft">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-done">
							<span class="sb-summary-label">Submitted</span>
							<strong id="sb-metric-submitted">0</strong>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student Group</th>
									<th>Course</th>
									<th>Briefing Type</th>
									<th>Status</th>
									<th>Briefing</th>
									<th>Date</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-safety-briefing-body">
								<tr>
									<td colspan="7" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="lv-practical-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>LV</span>
							<div>
								<h3>LV Practical Assessment</h3>
								<p class="panel-subtitle">Open the digital Light Vehicle + Manual Handling assessment for each learner in a student group.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary" id="lv-practical-open-btn">Open Assessment</button>
						</div>
					</div>
					<div class="sb-summary-cards" id="lv-practical-summary">
						<div class="sb-summary-card">
							<span class="sb-summary-label">Total Groups</span>
							<strong id="lv-metric-total">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-pending">
							<span class="sb-summary-label">Not Started</span>
							<strong id="lv-metric-pending">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-draft">
							<span class="sb-summary-label">In Progress</span>
							<strong id="lv-metric-draft">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-done">
							<span class="sb-summary-label">Complete</span>
							<strong id="lv-metric-submitted">0</strong>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student Group</th>
									<th>Course</th>
									<th>Learners</th>
									<th>Started</th>
									<th>Submitted</th>
									<th>Pending</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-lv-practical-body">
								<tr>
									<td colspan="8" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="off-road-practical-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>OR</span>
							<div>
								<h3>Off Road Practical Assessment</h3>
								<p class="panel-subtitle">Open the digital ADNOC Off-road and Desert assessment for each learner in a student group.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary" id="off-road-practical-open-btn">Open Assessment</button>
						</div>
					</div>
					<div class="sb-summary-cards" id="off-road-practical-summary">
						<div class="sb-summary-card">
							<span class="sb-summary-label">Total Groups</span>
							<strong id="off-road-metric-total">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-pending">
							<span class="sb-summary-label">Not Started</span>
							<strong id="off-road-metric-pending">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-draft">
							<span class="sb-summary-label">In Progress</span>
							<strong id="off-road-metric-draft">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-done">
							<span class="sb-summary-label">Complete</span>
							<strong id="off-road-metric-submitted">0</strong>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student Group</th>
									<th>Course</th>
									<th>Learners</th>
									<th>Started</th>
									<th>Submitted</th>
									<th>Pending</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-off-road-practical-body">
								<tr>
									<td colspan="8" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="rospa-practical-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>RP</span>
							<div>
								<h3>ROSPA Practical Assessment</h3>
								<p class="panel-subtitle">Open the digital RoSPA Light, Off-Road & Desert assessment for each learner in a student group.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary" id="rospa-practical-open-btn">Open Assessment</button>
						</div>
					</div>
					<div class="sb-summary-cards" id="rospa-practical-summary">
						<div class="sb-summary-card">
							<span class="sb-summary-label">Total Groups</span>
							<strong id="rospa-metric-total">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-pending">
							<span class="sb-summary-label">Not Started</span>
							<strong id="rospa-metric-pending">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-draft">
							<span class="sb-summary-label">In Progress</span>
							<strong id="rospa-metric-draft">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-done">
							<span class="sb-summary-label">Complete</span>
							<strong id="rospa-metric-submitted">0</strong>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student Group</th>
									<th>Course</th>
									<th>Learners</th>
									<th>Started</th>
									<th>Submitted</th>
									<th>Pending</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-rospa-practical-body">
								<tr>
									<td colspan="8" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="rospa-learning-outcome-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>LO</span>
							<div>
								<h3>ROSPA Learning Outcome Assessment</h3>
								<p class="panel-subtitle">Open the Defensive Driving for Light Vehicle learning outcome record for each learner in a student group.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary" id="rospa-learning-outcome-open-btn">Open Assessment</button>
						</div>
					</div>
					<div class="sb-summary-cards" id="rospa-learning-outcome-summary">
						<div class="sb-summary-card">
							<span class="sb-summary-label">Total Groups</span>
							<strong id="rlo-metric-total">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-pending">
							<span class="sb-summary-label">Not Started</span>
							<strong id="rlo-metric-pending">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-draft">
							<span class="sb-summary-label">In Progress</span>
							<strong id="rlo-metric-draft">0</strong>
						</div>
						<div class="sb-summary-card sb-summary-done">
							<span class="sb-summary-label">Complete</span>
							<strong id="rlo-metric-submitted">0</strong>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Student Group</th>
									<th>Course</th>
									<th>Learners</th>
									<th>Started</th>
									<th>Submitted</th>
									<th>Pending</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-rospa-learning-outcome-body">
								<tr>
									<td colspan="8" class="empty-state">Loading...</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="wms-pretest-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>WM</span>
							<div>
								<h3>WMS Pretest</h3>
								<p class="panel-subtitle">English proficiency pre-tests (WMS pre-requisite) for candidates.</p>
							</div>
						</div>
						<div>
							<a class="portal-btn portal-btn-ghost" href="/wms-pretest" target="_blank" rel="noopener">Open Guest Portal</a>
							<button type="button" class="portal-btn portal-btn-primary instructor-form-new-btn" data-form-key="wms_pretest">New WMS Pretest</button>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Test</th>
									<th>Candidate</th>
									<th>Group</th>
									<th>Date</th>
									<th>Result</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-wms-pretest-body">
								<tr><td colspan="7" class="empty-state">Loading...</td></tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>

			<div class="portal-section" id="adsd-pretest-section" hidden>
				<div class="portal-panel">
					<div class="panel-header">
						<div class="panel-title">
							<span>AD</span>
							<div>
								<h3>ADSD Pretest</h3>
								<p class="panel-subtitle">ADSD theory pre-tests for your assigned students.</p>
							</div>
						</div>
						<div>
							<button type="button" class="portal-btn portal-btn-primary instructor-form-new-btn" data-form-key="adsd_pretest">New ADSD Pretest</button>
						</div>
					</div>
					<div class="table-responsive">
						<table class="table">
							<thead>
								<tr>
									<th>Test</th>
									<th>Candidate</th>
									<th>Group</th>
									<th>Date</th>
									<th>Result</th>
									<th>Status</th>
									<th>Action</th>
								</tr>
							</thead>
							<tbody id="instructor-adsd-pretest-body">
								<tr><td colspan="7" class="empty-state">Loading...</td></tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>
		</div>
	`).appendTo(page.body);

	var attendanceOffset = 0;
	var cardsOffset = 0;
	var quizOffset = 0;
	var resultOffset = 0;
	var formSectionOffsets = {
		resit: 0,
		assessor_checklist: 0,
		safety_briefing: 0,
		wms_pretest: 0,
		adsd_pretest: 0
	};
	var pageSize = 50;
	var certConfirmOffset = 0;
	var isAdnocInstructor = false;
	var safetyBriefingTypes = [];
	var formFlags = {
		safety_briefing: 0,
		assessor_checklist: 0,
		rospa: 0
	};
	var filterState = {
		instructor: "",
		course: "",
		student_group: "",
		student: "",
		confirmation_status: "Pending"
	};
	var filterControls = {};

	var loadedSections = {};
	init_filters();
	init_tabs();
	init_instructor_form_actions();
	init_safety_briefing_actions();
	init_lv_practical_actions();
	init_off_road_practical_actions();
	init_rospa_practical_actions();
	init_rospa_learning_outcome_actions();
	load_portal_data();
	loadedSections["attendance-section"] = 1;
	loadedSections["cards-section"] = 1;

	function load_portal_data() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_portal_data",
			args: {
				attendance_limit: pageSize,
				attendance_offset: attendanceOffset,
				card_limit: pageSize,
				card_offset: cardsOffset,
				student_group: filterState.student_group,
				student: filterState.student,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				apply_form_flags(message.form_flags);
				render_attendance(message.attendance || [], attendanceOffset > 0);
				render_cards(message.cards || [], cardsOffset > 0);
				if (attendanceOffset === 0 && cardsOffset === 0) {
					render_metrics(
						message.attendance || [],
						message.cards || [],
						message.attendance_total,
						message.present_total,
						message.cards_total
					);
				}
			},
			error: function () {
				apply_form_flags({});
				render_attendance([]);
				render_cards([]);
				render_metrics([], []);
				frappe.msgprint("Unable to load instructor data.");
			}
		});
	}

	function load_section_data(target) {
		if (target === "quiz-section") {
			load_quiz_status();
		} else if (target === "result-section") {
			load_results();
		} else if (target === "certificate-confirm-section") {
			load_certificate_confirmations();
		} else if (target === "bulk-assessment-section") {
			load_bulk_assessments();
		} else if (target === "resit-section") {
			load_instructor_form_section("resit");
		} else if (target === "assessor-checklist-section") {
			load_instructor_form_section("assessor_checklist");
		} else if (target === "safety-briefing-section") {
			load_safety_briefing_groups();
		} else if (target === "lv-practical-section") {
			load_lv_practical_groups();
		} else if (target === "off-road-practical-section") {
			load_off_road_practical_groups();
		} else if (target === "rospa-practical-section") {
			load_rospa_practical_groups();
		} else if (target === "rospa-learning-outcome-section") {
			load_rospa_learning_outcome_groups();
		} else if (target === "wms-pretest-section") {
			load_instructor_form_section("wms_pretest");
		} else if (target === "adsd-pretest-section") {
			load_instructor_form_section("adsd_pretest");
		}
	}

	function ensure_section_loaded(target) {
		if (!target || loadedSections[target]) {
			return;
		}
		loadedSections[target] = 1;
		load_section_data(target);
	}

	function init_tabs() {
		$('.portal-tab').off('click').on('click', function () {
			if (this.hidden) {
				return;
			}
			var target = $(this).data('target');
			$('.portal-tab').removeClass('active');
			$(this).addClass('active');
			$('.portal-section').attr('hidden', true);
			$(`#${target}`).removeAttr('hidden');
			ensure_section_loaded(target);
		});
	}

	function apply_form_flags(flags) {
		formFlags = {
			safety_briefing: flags && flags.safety_briefing ? 1 : 0,
			assessor_checklist: flags && flags.assessor_checklist ? 1 : 0,
			rospa: flags && flags.rospa ? 1 : 0
		};
		var activeWasHidden = false;
		$(".portal-tab[data-form-flag]").each(function () {
			var $tab = $(this);
			var show = !!formFlags[$tab.data("form-flag")];
			if (show) {
				$tab.removeAttr("hidden");
			} else {
				if ($tab.hasClass("active")) {
					activeWasHidden = true;
				}
				$tab.attr("hidden", true).removeClass("active");
				$("#" + $tab.data("target")).attr("hidden", true);
			}
		});
		if (activeWasHidden) {
			$('.portal-tab[data-target="attendance-section"]').trigger("click");
		}
	}

	function init_filters() {
		filterControls.instructor = make_filter_control({
			label: "Instructor Name",
			fieldname: "instructor",
			options: "Instructor",
			parent: $("#filter-instructor")
		});
		filterControls.course = make_filter_control({
			label: "Course",
			fieldname: "course",
			options: "Course",
			parent: $("#filter-course"),
			get_query: function () {
				return {
					query: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_courses"
				};
			}
		});
		filterControls.student_group = make_filter_control({
			label: "Student Group",
			fieldname: "student_group",
			options: "Student Group",
			parent: $("#filter-student-group"),
			get_query: function () {
				var query = {
					query: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_student_groups"
				};
				if (filterControls.course && filterControls.course.get_value()) {
					query.filters = { course: filterControls.course.get_value() };
				}
				return query;
			}
		});
		filterControls.student = make_filter_control({
			label: "Student Name",
			fieldname: "student",
			options: "Student",
			parent: $("#filter-student")
		});

		filterControls.confirmation_status = frappe.ui.form.make_control({
			df: {
				label: "Confirmation Status",
				fieldname: "confirmation_status",
				fieldtype: "Select",
				options: ["Pending", "Confirmed", "All"].join("\n"),
				default: "Pending"
			},
			parent: $("#filter-confirm-status"),
			render_input: true
		});
		filterControls.confirmation_status.refresh();
		if (filterControls.confirmation_status.set_value) {
			filterControls.confirmation_status.set_value("Pending");
		}
		if (filterControls.confirmation_status.$input) {
			filterControls.confirmation_status.$input.on("change", function () {
				certConfirmOffset = 0;
				filterState.confirmation_status =
					(filterControls.confirmation_status && filterControls.confirmation_status.get_value()) || "Pending";
				load_certificate_confirmations();
			});
		}

		$("#portal-reset-filters").off('click').on('click', function () {
			Object.values(filterControls).forEach(function (control) {
				if (!control || !control.set_value) return;
				if (control.df && control.df.fieldname === "confirmation_status") {
					control.set_value("Pending");
				} else {
					control.set_value("");
				}
			});
			apply_filters();
		});
	}

	function make_filter_control(config) {
		var df = {
			label: config.label,
			fieldname: config.fieldname,
			fieldtype: "Link",
			options: config.options
		};
		if (config.get_query) {
			df.get_query = config.get_query;
		}
		var control = frappe.ui.form.make_control({
			df: df,
			parent: config.parent,
			render_input: true
		});
		control.refresh();
		if (control.$input) {
			control.$input.on('change', apply_filters);
			control.$input.on('awesomplete-selectcomplete', apply_filters);
		}
		return control;
	}

	function apply_filters() {
		filterState = {
			instructor: (filterControls.instructor && filterControls.instructor.get_value()) || "",
			course: (filterControls.course && filterControls.course.get_value()) || "",
			student_group: (filterControls.student_group && filterControls.student_group.get_value()) || "",
			student: (filterControls.student && filterControls.student.get_value()) || "",
			confirmation_status:
				(filterControls.confirmation_status && filterControls.confirmation_status.get_value()) || "Pending"
		};
		attendanceOffset = 0;
		cardsOffset = 0;
		quizOffset = 0;
		resultOffset = 0;
		certConfirmOffset = 0;
		reset_form_section_offsets();
		loadedSections = {
			"attendance-section": 1,
			"cards-section": 1
		};
		load_portal_data();
		var activeTarget = $(".portal-tab.active").data("target") || "attendance-section";
		if (activeTarget !== "attendance-section" && activeTarget !== "cards-section") {
			loadedSections[activeTarget] = 1;
			load_section_data(activeTarget);
		}
	}

	function render_attendance(records, append) {
		var $body = $("#instructor-attendance-body");
		if (!append) {
			$body.empty();
			records = records.slice().sort(function (a, b) {
				var dateA = a.date ? new Date(a.date) : new Date(0);
				var dateB = b.date ? new Date(b.date) : new Date(0);
				return dateB - dateA;
			});
		}

		if (!records.length) {
			if (!append) {
				$body.append(`
					<tr>
						<td colspan="7" class="empty-state">No attendance records found.</td>
					</tr>
				`);
			}
			return;
		}

		records.forEach(function (row) {
			var attendanceLink = row.name
				? `<a href="/app/student-attendance/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`
				: "";
			var studentLink = row.student
				? `<a href="/app/student/${frappe.utils.escape_html(row.student)}">${frappe.utils.escape_html(row.student)}</a>`
				: "";
			var groupLink = row.student_group
				? `<a href="/app/student-group/${frappe.utils.escape_html(row.student_group)}">${frappe.utils.escape_html(row.student_group)}</a>`
				: "";
			var dateLabel = row.date ? frappe.datetime.str_to_user(row.date) : "";
			var statusLabel = row.status || "";
			var statusClass = statusLabel === "Absent" ? "absent" : "";
			var signatureCell = "";
			var actionCell = "";

			if (row.custom_student_signature) {
				signatureCell = `<span class="signature"><img src="${row.custom_student_signature}" alt="Signature"></span>`;
				if (row.docstatus === 0) {
					actionCell = `
						<button class="portal-btn portal-btn-primary att-submit-btn" data-name="${row.name}">Submit</button>
					`;
				} else {
					actionCell = `<span class="text-muted">Submitted</span>`;
				}
			} else if (row.docstatus === 0) {
				signatureCell = `
					<canvas class="signature-canvas" id="att-sign-${row.name}" width="160" height="64"></canvas>
				`;
				actionCell = `
					<div class="d-flex gap-2">
						<button class="portal-btn portal-btn-ghost att-clear-btn" data-name="${row.name}">Clear</button>
						<button class="portal-btn portal-btn-primary att-sign-btn" data-name="${row.name}">Sign & Submit</button>
					</div>
				`;
			} else {
				signatureCell = `<span class="text-muted">No signature</span>`;
				actionCell = `<span class="text-muted">Submitted</span>`;
			}

			$body.append(`
				<tr>
					<td>
						<div class="data-title">${attendanceLink}</div>
						<div class="data-meta">${row.docstatus === 1 ? "Submitted" : "Draft"}</div>
					</td>
					<td>
						<div class="data-title">${groupLink}</div>
					</td>
					<td>
						<div class="data-title">${studentLink}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
					</td>
					<td>
						<div class="data-title">${frappe.utils.escape_html(dateLabel || "")}</div>
					</td>
					<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel || "-")}</span></td>
					<td>${signatureCell || `<span class="signature-inline">No signature</span>`}</td>
					<td>${actionCell}</td>
				</tr>
			`);
		});

		init_signature_canvases('att-sign-');
		bind_attendance_actions();
		bind_attendance_load_more(records.length);
	}

	function render_cards(records, append) {
		var $body = $("#instructor-cards-body");
		if (!append) {
			$body.empty();
			records = records.slice().sort(function (a, b) {
				var nameA = (a.student_name || a.student || "").toLowerCase();
				var nameB = (b.student_name || b.student || "").toLowerCase();
				return nameA.localeCompare(nameB);
			});
		}

		if (!records.length) {
			if (!append) {
				$body.append(`
					<tr>
						<td colspan="5" class="empty-state">No student cards found.</td>
					</tr>
				`);
			}
			return;
		}

		records.forEach(function (row) {
			var cardLink = row.name
				? `<a href="/app/student-card/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`
				: "";
			var studentLink = row.student
				? `<a href="/app/student/${frappe.utils.escape_html(row.student)}">${frappe.utils.escape_html(row.student)}</a>`
				: "";
			var groupLink = row.student_group
				? `<a href="/app/student-group/${frappe.utils.escape_html(row.student_group)}">${frappe.utils.escape_html(row.student_group)}</a>`
				: "";

			var signatureHtml = "";
			var actionCell = "";

			if (row.student_signature) {
				signatureHtml = `<span class="signature"><img src="${row.student_signature}" alt="Signature"></span>`;
				if (row.docstatus === 0) {
					actionCell = `
						<button class="portal-btn portal-btn-primary card-submit-btn" data-name="${row.name}">Submit</button>
					`;
				} else {
					actionCell = `<span class="text-muted">Submitted</span>`;
				}
			} else if (row.docstatus === 0) {
				signatureHtml = `
					<canvas class="signature-canvas" id="card-sign-${row.name}" width="160" height="64"></canvas>
				`;
				actionCell = `
					<div class="d-flex gap-2">
						<button class="portal-btn portal-btn-ghost card-clear-btn" data-name="${row.name}">Clear</button>
						<button class="portal-btn portal-btn-primary card-sign-btn" data-name="${row.name}">Sign & Submit</button>
					</div>
				`;
			} else {
				signatureHtml = `<span class="text-muted">No signature</span>`;
				actionCell = `<span class="text-muted">Submitted</span>`;
			}

			$body.append(`
				<tr>
					<td>
						<div class="data-title">${cardLink}</div>
						<div class="data-meta">${row.docstatus === 1 ? "Submitted" : "Draft"}</div>
					</td>
					<td>
						<div class="data-title">${groupLink}</div>
					</td>
					<td>
						<div class="data-title">${studentLink}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
					</td>
					<td>${signatureHtml}</td>
					<td>${actionCell}</td>
				</tr>
			`);
		});

		init_signature_canvases('card-sign-');
		bind_card_actions();
		bind_cards_load_more(records.length);
	}

	function load_quiz_status() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_quiz_status",
			args: {
				limit: pageSize,
				offset: quizOffset,
				student_group: filterState.student_group,
				student: filterState.student,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				isAdnocInstructor = !!message.is_adnoc_instructor;
				render_quiz_status(message.records || [], quizOffset > 0);
			},
			error: function () {
				render_quiz_status([]);
				frappe.msgprint("Unable to load quiz status.");
			}
		});
	}

	function render_quiz_status(records, append) {
		var $body = $("#instructor-quiz-body");
		if (!append) {
			$body.empty();
		}

		if (!records.length) {
			if (!append) {
				$body.append(`
					<tr>
						<td colspan="7" class="empty-state">No quiz assignments found.</td>
					</tr>
				`);
			}
			return;
		}

		records.forEach(function (row) {
			var statusLabel = row.status || "Pending";
			var studentLink = row.student
				? `<a href="/app/student/${frappe.utils.escape_html(row.student)}">${frappe.utils.escape_html(row.student)}</a>`
				: "";
			var groupLink = row.student_group
				? `<a href="/app/student-group/${frappe.utils.escape_html(row.student_group)}">${frappe.utils.escape_html(row.student_group)}</a>`
				: "";
			var quizLink = row.quiz
				? `<a href="/app/quiz/${frappe.utils.escape_html(row.quiz)}">${frappe.utils.escape_html(row.quiz)}</a>`
				: "";
			var actionCell = "-";
			var bulkResultAction = "";
			if (row.bulk_result_enabled) {
				if (row.bulk_assessment_result) {
					bulkResultAction = `<a href="/app/assessment-result/${frappe.utils.escape_html(row.bulk_assessment_result)}">View Result</a>`;
				} else if ((row.status || "Pending") === "Pending") {
					bulkResultAction = `
						<button type="button"
							class="portal-btn portal-btn-primary bulk-result-btn"
							data-student="${frappe.utils.escape_html(row.student || "")}"
							data-student-name="${frappe.utils.escape_html(row.student_name || "")}"
							data-student-group="${frappe.utils.escape_html(row.student_group || "")}">
							Submit Result
						</button>
					`;
				}
			}

			if (row.activity) {
				var actionLinks = [
					`<a href="/app/quiz-activity/${frappe.utils.escape_html(row.activity)}">View</a>`
				];

				if ((row.theory_reports_enabled || isAdnocInstructor) && row.assessment_result) {
					var pdfParams = new URLSearchParams();
					pdfParams.append("assessment_result", row.assessment_result);
					var qs = pdfParams.toString();
					actionLinks.push(`
						<a class="portal-btn portal-btn-primary"
							href="/api/method/numerouno.numerouno.api.theory_assessment.download_theory_assessment_summary?${qs}"
							target="_blank"
							rel="noopener">
							Download Summary
						</a>
					`);
					actionLinks.push(`
						<a class="portal-btn portal-btn-primary"
							href="/api/method/numerouno.numerouno.api.theory_assessment.download_theory_assessment_questions?${qs}"
							target="_blank"
							rel="noopener">
							Download With Questions
						</a>
					`);
				}

				if (statusLabel === "Fail") {
					if (row.nyc_checklist) {
						actionLinks.push(`<a href="/app/nyc-reassessment-checklist/${frappe.utils.escape_html(row.nyc_checklist)}">NYC Checklist</a>`);
					} else {
						actionLinks.push(`
							<button type="button" class="portal-btn portal-btn-secondary nyc-checklist-btn"
								data-activity="${frappe.utils.escape_html(row.activity || "")}"
								data-assessment-result="${frappe.utils.escape_html(row.assessment_result || "")}">
								Create NYC Checklist
							</button>
						`);
					}
					if (row.retest_eligible === false) {
						actionLinks.push(`<span class="data-meta nyc-expired">Retest expired</span>`);
					} else if (row.retest_valid_until) {
						actionLinks.push(`<span class="data-meta">Retest until ${frappe.utils.escape_html(frappe.datetime.str_to_user(row.retest_valid_until))}</span>`);
					}
				}

				if (bulkResultAction) {
					actionLinks.push(bulkResultAction);
				}

				actionCell = `<div class="quiz-actions">${actionLinks.join("")}</div>`;
			} else {
				var params = new URLSearchParams();
				params.append("student_group", row.student_group || "");
				params.append("student_group_label", row.student_group || "");
				params.append("student", row.student || "");
				if (row.student_name) {
					params.append("student_name", row.student_name);
				}
				params.append("autostart", "1");
				var actionLinks = [`
					<a class="portal-btn portal-btn-primary" href="/public_quiz_3.html?${params.toString()}" target="_blank" rel="noopener">
						Create
					</a>
				`];
				if (bulkResultAction) {
					actionLinks.push(bulkResultAction);
				}
				actionCell = `<div class="quiz-actions">${actionLinks.join("")}</div>`;
			}

			var statusClass = statusLabel === "Pass" ? "pass" : statusLabel === "Fail" ? "fail" : "pending";
			var dateLabel = row.activity_date ? frappe.datetime.str_to_user(row.activity_date) : "-";
			var scoreMeta = row.percentage != null
				? `<div class="data-meta">${row.percentage}%</div>`
				: "";

			$body.append(`
				<tr>
					<td>
						<div class="data-title">${studentLink}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
					</td>
					<td><div class="data-title">${groupLink}</div></td>
					<td><div class="data-title">${quizLink}</div></td>
					<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
					<td><div class="data-title">${frappe.utils.escape_html(row.score || "-")}</div>${scoreMeta}</td>
					<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
					<td>${actionCell}</td>
				</tr>
			`);
		});

		bind_bulk_result_buttons();
		bind_nyc_checklist_buttons();
		bind_quiz_load_more(records.length);
	}

	function bind_nyc_checklist_buttons() {
		$(".nyc-checklist-btn").off("click").on("click", function () {
			var $button = $(this);
			frappe.call({
				method: "numerouno.numerouno.page.instructor_portal.instructor_portal.create_nyc_reassessment_checklist",
				args: {
					quiz_activity: $button.data("activity"),
					assessment_result: $button.data("assessment-result")
				},
				freeze: true,
				callback: function (r) {
					if (r.exc || !r.message) return;
					var name = r.message.name;
					if (r.message.existing) {
						frappe.show_alert({ message: __("Opening existing NYC Reassessment Checklist"), indicator: "blue" });
					} else {
						frappe.show_alert({ message: __("NYC Reassessment Checklist created"), indicator: "green" });
					}
					frappe.set_route("Form", "NYC Reassessment Checklist", name);
				}
			});
		});
	}

	function bind_bulk_result_buttons() {
		$(".bulk-result-btn").off("click").on("click", function () {
			var $button = $(this);
			show_pass_fail_result_dialog({
				student: $button.data("student"),
				student_name: $button.data("student-name"),
				student_group: $button.data("student-group")
			});
		});
	}

	function show_pass_fail_result_dialog(row) {
		var dialog = new frappe.ui.Dialog({
			title: "Submit Assessment Result",
			fields: [
				{
					fieldtype: "HTML",
					options: `
						<div class="data-title">${frappe.utils.escape_html(row.student || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_group || "")}</div>
					`
				},
				{
					label: "Status",
					fieldname: "status",
					fieldtype: "Select",
					options: "Pass\nFail",
					default: "Pass",
					reqd: 1
				}
			],
			primary_action_label: "Submit",
			primary_action(values) {
				frappe.call({
					method: "numerouno.numerouno.page.instructor_portal.instructor_portal.submit_instructor_pass_fail_result",
					args: {
						student_group: row.student_group,
						student: row.student,
						status: values.status
					},
					freeze: true,
					freeze_message: "Submitting result...",
					callback: function (r) {
						if (r.exc) {
							return;
						}
						dialog.hide();
						frappe.show_alert({
							message: "Assessment Result submitted",
							indicator: "green"
						});
						quizOffset = 0;
						resultOffset = 0;
						load_quiz_status();
						load_results();
					}
				});
			}
		});
		dialog.show();
	}

	function bind_quiz_load_more(count) {
		$("#quiz-load-more").remove();
		if (count < pageSize) return;

		$("#quiz-section .portal-panel").append(`
			<div class="mt-2 text-center">
				<button type="button" class="portal-btn portal-btn-ghost" id="quiz-load-more">Load more</button>
			</div>
		`);

		$("#quiz-load-more").off('click').on('click', function () {
			quizOffset += pageSize;
			load_quiz_status();
		});
	}

	function load_results() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_results",
			args: {
				limit: pageSize,
				offset: resultOffset,
				student_group: filterState.student_group,
				student: filterState.student,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				isAdnocInstructor = !!message.is_adnoc_instructor;
				render_results(message.records || [], resultOffset > 0);
			},
			error: function () {
				render_results([]);
				frappe.msgprint("Unable to load results.");
			}
		});
	}

	function load_certificate_confirmations() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_results",
			args: {
				limit: pageSize,
				offset: certConfirmOffset,
				student_group: filterState.student_group,
				student: filterState.student,
				course: filterState.course,
				instructor: filterState.instructor,
				confirmation_status: filterState.confirmation_status || "Pending"
			},
			callback: function (r) {
				var message = r.message || {};
				render_certificate_confirmations(message.records || [], certConfirmOffset > 0);
			},
			error: function () {
				render_certificate_confirmations([]);
				frappe.msgprint("Unable to load certificate confirmations.");
			}
		});
	}

	function render_certificate_confirmations(records, append) {
		var $body = $("#instructor-certificate-confirm-body");
		if (!append) {
			$body.empty();
			$("#cert-select-all").prop("checked", false);
		}

		if (!records.length) {
			if (!append) {
				$body.append(`
					<tr>
						<td colspan="10" class="empty-state">No assessment results match these filters.</td>
					</tr>
				`);
			}
			bind_certificate_confirm_actions();
			return;
		}

		records.forEach(function (row) {
			var resultLink = row.name
				? `<a href="/app/assessment-result/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`
				: "";
			var studentLink = row.student
				? `<a href="/app/student/${frappe.utils.escape_html(row.student)}">${frappe.utils.escape_html(row.student)}</a>`
				: "";
			var groupLink = row.student_group
				? `<a href="/app/student-group/${frappe.utils.escape_html(row.student_group)}">${frappe.utils.escape_html(row.student_group)}</a>`
				: "";
			var statusLabel = row.docstatus === 1 ? "Submitted" : "Draft";
			var statusClass = row.docstatus === 1 ? "pass" : "pending";
			var trainerConfirmed = !!row.trainer_confirmed;
			var confirmCell = trainerConfirmed
				? `<span class="status-pill pass">Confirmed</span>`
				: `<span class="status-pill pending">Pending</span>`;
			var confirmedOn = row.custom_trainer_confirmed_on
				? frappe.datetime.str_to_user(row.custom_trainer_confirmed_on)
				: "-";
			var actionLinks = [];
			if (row.can_confirm_certificate && row.name) {
				if (trainerConfirmed) {
					actionLinks.push(`
						<button type="button"
							class="portal-btn portal-btn-ghost cert-row-confirm-btn"
							data-assessment-result="${frappe.utils.escape_html(row.name)}"
							data-confirmed="0">
							Undo Confirm
						</button>
					`);
				} else {
					actionLinks.push(`
						<button type="button"
							class="portal-btn portal-btn-primary cert-row-confirm-btn"
							data-assessment-result="${frappe.utils.escape_html(row.name)}"
							data-confirmed="1">
							Confirm
						</button>
					`);
				}
			}
			actionLinks.push(
				`<a href="/app/assessment-result/${frappe.utils.escape_html(row.name || "")}">View</a>`
			);

			$body.append(`
				<tr>
					<td>
						${row.name ? `<input type="checkbox" class="cert-select-row" value="${frappe.utils.escape_html(row.name)}">` : ""}
					</td>
					<td><div class="data-title">${resultLink}</div></td>
					<td>
						<div class="data-title">${studentLink}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
					</td>
					<td><div class="data-title">${groupLink}</div></td>
					<td><div class="data-title">${frappe.utils.escape_html(row.course || "-")}</div></td>
					<td><div class="data-title">${frappe.utils.escape_html(row.grade || "-")}</div></td>
					<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
					<td>${confirmCell}</td>
					<td><div class="data-title">${frappe.utils.escape_html(confirmedOn)}</div></td>
					<td><div class="quiz-actions">${actionLinks.join("")}</div></td>
				</tr>
			`);
		});

		bind_certificate_confirm_actions();
		bind_certificate_confirm_load_more(records.length);
	}

	function bind_certificate_confirm_actions() {
		$("#cert-select-all").off("change").on("change", function () {
			var checked = $(this).is(":checked");
			$("#instructor-certificate-confirm-body .cert-select-row").prop("checked", checked);
		});

		$(".cert-row-confirm-btn").off("click").on("click", function () {
			var $button = $(this);
			var confirmed = Number($button.data("confirmed") || 0);
			frappe.call({
				method: "numerouno.numerouno.page.instructor_portal.instructor_portal.confirm_assessment_result_for_certificate",
				args: {
					assessment_result: $button.data("assessment-result"),
					confirmed: confirmed,
				},
				freeze: true,
				freeze_message: confirmed ? __("Confirming...") : __("Clearing confirmation..."),
				callback: function (r) {
					if (r.exc) return;
					frappe.show_alert({
						message: confirmed ? __("Confirmed for certificate") : __("Confirmation cleared"),
						indicator: "green",
					});
					certConfirmOffset = 0;
					resultOffset = 0;
					load_certificate_confirmations();
					load_results();
				},
			});
		});

		$("#cert-confirm-selected").off("click").on("click", function () {
			var names = $("#instructor-certificate-confirm-body .cert-select-row:checked")
				.map(function () { return $(this).val(); })
				.get();
			if (!names.length) {
				frappe.msgprint(__("Select at least one student."));
				return;
			}
			bulk_confirm_certificate_rows(names);
		});

		$("#cert-confirm-all-visible").off("click").on("click", function () {
			var names = $("#instructor-certificate-confirm-body .cert-select-row")
				.map(function () { return $(this).val(); })
				.get();
			if (!names.length) {
				frappe.msgprint(__("No students visible to confirm."));
				return;
			}
			bulk_confirm_certificate_rows(names);
		});
	}

	function bulk_confirm_certificate_rows(names) {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.bulk_confirm_assessment_results_for_certificate",
			args: {
				assessment_results: names,
				confirmed: 1,
			},
			freeze: true,
			freeze_message: __("Confirming students for certificate..."),
			callback: function (r) {
				if (r.exc) return;
				var count = ((r.message || {}).updated || []).length;
				frappe.show_alert({
					message: __("Confirmed {0} student(s) for certificate", [count]),
					indicator: "green",
				});
				certConfirmOffset = 0;
				resultOffset = 0;
				load_certificate_confirmations();
				load_results();
			},
		});
	}

	function bind_certificate_confirm_load_more(count) {
		$("#cert-confirm-load-more").remove();
		if (count < pageSize) return;

		$("#certificate-confirm-section .portal-panel").append(`
			<div class="mt-2 text-center">
				<button type="button" class="portal-btn portal-btn-ghost" id="cert-confirm-load-more">Load more</button>
			</div>
		`);

		$("#cert-confirm-load-more").off("click").on("click", function () {
			certConfirmOffset += pageSize;
			load_certificate_confirmations();
		});
	}

	function render_results(records, append) {
		var $body = $("#instructor-result-body");
		if (!append) {
			$body.empty();
			$("#result-select-all").prop("checked", false);
		}

		if (!records.length) {
			if (!append) {
				$body.append(`
					<tr>
						<td colspan="12" class="empty-state">No assessment results found.</td>
					</tr>
				`);
			}
			return;
		}

		records.forEach(function (row) {
			var resultLink = row.name
				? `<a href="/app/assessment-result/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`
				: "";
			var studentLink = row.student
				? `<a href="/app/student/${frappe.utils.escape_html(row.student)}">${frappe.utils.escape_html(row.student)}</a>`
				: "";
			var groupLink = row.student_group
				? `<a href="/app/student-group/${frappe.utils.escape_html(row.student_group)}">${frappe.utils.escape_html(row.student_group)}</a>`
				: "";
			var planLink = row.assessment_plan
				? `<a href="/app/assessment-plan/${frappe.utils.escape_html(row.assessment_plan)}">${frappe.utils.escape_html(row.assessment_plan)}</a>`
				: "";
			var scoreLabel = format_result_score(row);
			var statusLabel = row.docstatus === 1 ? "Submitted" : "Draft";
			var statusClass = row.docstatus === 1 ? "pass" : "pending";
			var modifiedLabel = row.modified ? frappe.datetime.str_to_user(row.modified) : "-";
			var trainerConfirmed = !!row.trainer_confirmed;
			var confirmCell = trainerConfirmed
				? `<span class="status-pill pass">Confirmed</span>`
				: `<span class="status-pill pending">Pending</span>`;
			var actionLinks = [
				`<a href="/app/assessment-result/${frappe.utils.escape_html(row.name || "")}">View</a>`
			];

			if (row.can_confirm_certificate && row.name) {
				if (trainerConfirmed) {
					actionLinks.push(`
						<button type="button"
							class="portal-btn portal-btn-ghost confirm-certificate-btn"
							data-assessment-result="${frappe.utils.escape_html(row.name)}"
							data-confirmed="0">
							Undo Confirm
						</button>
					`);
				} else {
					actionLinks.push(`
						<button type="button"
							class="portal-btn portal-btn-primary confirm-certificate-btn"
							data-assessment-result="${frappe.utils.escape_html(row.name)}"
							data-confirmed="1">
							Confirm for Certificate
						</button>
					`);
				}
			}

			if (row.theory_reports_enabled && row.name) {
				var pdfParams = new URLSearchParams();
				pdfParams.append("assessment_result", row.name);
				var qs = pdfParams.toString();
				actionLinks.push(`
					<a class="portal-btn portal-btn-primary"
						href="/api/method/numerouno.numerouno.api.theory_assessment.download_theory_assessment_summary?${qs}"
						target="_blank"
						rel="noopener">
						Download Summary
					</a>
				`);
				actionLinks.push(`
					<a class="portal-btn portal-btn-primary"
						href="/api/method/numerouno.numerouno.api.theory_assessment.download_theory_assessment_questions?${qs}"
						target="_blank"
						rel="noopener">
						Download With Questions
					</a>
				`);
			}

			var makeModelCell = `<span class="data-meta">-</span>`;
			if (row.make_model_required) {
				if (row.make_model_pending) {
					makeModelCell = `<span class="status-pill pending">Pending</span>`;
					actionLinks.push(`
						<button type="button"
							class="portal-btn portal-btn-primary add-make-model-btn"
							data-assessment-result="${frappe.utils.escape_html(row.name || "")}"
							data-make="${frappe.utils.escape_html(row.make || "")}"
							data-model="${frappe.utils.escape_html(row.model || "")}"
							data-capacity="${frappe.utils.escape_html(row.capacity || "")}">
							Add Make, Model & Capacity
						</button>
					`);
				} else {
					makeModelCell = `
						<div class="data-title">${frappe.utils.escape_html(row.make || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.model || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.capacity || "")}</div>
					`;
					actionLinks.push(`
						<button type="button"
							class="portal-btn portal-btn-ghost add-make-model-btn"
							data-assessment-result="${frappe.utils.escape_html(row.name || "")}"
							data-make="${frappe.utils.escape_html(row.make || "")}"
							data-model="${frappe.utils.escape_html(row.model || "")}"
							data-capacity="${frappe.utils.escape_html(row.capacity || "")}">
							Edit Make, Model & Capacity
						</button>
					`);
				}
			}

			var selectCell = row.name
				? `<input type="checkbox" class="result-select-row" value="${frappe.utils.escape_html(row.name)}">`
				: "";

			$body.append(`
				<tr>
					<td>${selectCell}</td>
					<td><div class="data-title">${resultLink}</div></td>
					<td>
						<div class="data-title">${studentLink}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
					</td>
					<td><div class="data-title">${groupLink}</div></td>
					<td><div class="data-title">${planLink}</div></td>
					<td><div class="data-title">${frappe.utils.escape_html(scoreLabel)}</div></td>
					<td><div class="data-title">${frappe.utils.escape_html(row.grade || "-")}</div></td>
					<td>${makeModelCell}</td>
					<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
					<td>${confirmCell}</td>
					<td><div class="data-title">${frappe.utils.escape_html(modifiedLabel)}</div></td>
					<td><div class="quiz-actions">${actionLinks.join("")}</div></td>
				</tr>
			`);
		});

		bind_make_model_buttons();
		bind_confirm_certificate_buttons();
		bind_result_bulk_confirm();
		bind_result_load_more(records.length);
	}

	function bind_confirm_certificate_buttons() {
		$(".confirm-certificate-btn").off("click").on("click", function () {
			var $button = $(this);
			var assessmentResult = $button.data("assessment-result");
			var confirmed = Number($button.data("confirmed") || 0);
			frappe.call({
				method: "numerouno.numerouno.page.instructor_portal.instructor_portal.confirm_assessment_result_for_certificate",
				args: {
					assessment_result: assessmentResult,
					confirmed: confirmed,
				},
				freeze: true,
				freeze_message: confirmed ? __("Confirming for certificate...") : __("Clearing confirmation..."),
				callback: function (r) {
					if (r.exc) return;
					frappe.show_alert({
						message: confirmed ? __("Confirmed for certificate") : __("Confirmation cleared"),
						indicator: "green",
					});
					resultOffset = 0;
					certConfirmOffset = 0;
					load_results();
					load_certificate_confirmations();
				},
			});
		});
	}

	function bind_result_bulk_confirm() {
		$("#result-select-all").off("change").on("change", function () {
			var checked = $(this).is(":checked");
			$("#instructor-result-body .result-select-row").prop("checked", checked);
		});

		$("#result-confirm-selected").off("click").on("click", function () {
			var names = $("#instructor-result-body .result-select-row:checked")
				.map(function () { return $(this).val(); })
				.get();
			if (!names.length) {
				frappe.msgprint(__("Select at least one student result."));
				return;
			}
			bulk_confirm_results(names);
		});

		$("#result-confirm-all-visible").off("click").on("click", function () {
			var names = $("#instructor-result-body .result-select-row")
				.map(function () { return $(this).val(); })
				.get();
			if (!names.length) {
				frappe.msgprint(__("No results visible to confirm."));
				return;
			}
			bulk_confirm_results(names);
		});
	}

	function bulk_confirm_results(names) {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.bulk_confirm_assessment_results_for_certificate",
			args: {
				assessment_results: names,
				confirmed: 1,
			},
			freeze: true,
			freeze_message: __("Confirming students for certificate..."),
			callback: function (r) {
				if (r.exc) return;
				var msg = r.message || {};
				var count = (msg.updated || []).length;
				frappe.show_alert({
					message: __("Confirmed {0} student(s) for certificate", [count]),
					indicator: "green",
				});
				resultOffset = 0;
				certConfirmOffset = 0;
				load_results();
				load_certificate_confirmations();
			},
		});
	}

	function bind_make_model_buttons() {
		$(".add-make-model-btn").off("click").on("click", function () {
			var $button = $(this);
			show_make_model_dialog({
				name: $button.data("assessment-result"),
				make: $button.data("make") || "",
				model: $button.data("model") || "",
				capacity: $button.data("capacity") || "",
			});
		});
	}

	function show_make_model_dialog(row) {
		var dialog = new frappe.ui.Dialog({
			title: __("Add Make, Model & Capacity"),
			fields: [
				{
					fieldname: "make",
					fieldtype: "Data",
					label: __("Make"),
					reqd: 1,
					default: row.make || "",
				},
				{
					fieldname: "model",
					fieldtype: "Data",
					label: __("Model"),
					reqd: 1,
					default: row.model || "",
				},
				{
					fieldname: "capacity",
					fieldtype: "Data",
					label: __("Capacity"),
					reqd: 1,
					default: row.capacity || "",
				},
			],
			primary_action_label: __("Save"),
			primary_action: function (values) {
				frappe.call({
					method: "numerouno.numerouno.page.instructor_portal.instructor_portal.update_assessment_result_make_model",
					args: {
						assessment_result: row.name,
						make: values.make,
						model: values.model,
						capacity: values.capacity,
					},
					freeze: true,
					freeze_message: __("Saving make, model and capacity..."),
					callback: function (r) {
						if (r.exc) return;
						dialog.hide();
						frappe.show_alert({ message: __("Make, Model & Capacity saved"), indicator: "green" });
						resultOffset = 0;
						load_results();
					},
				});
			},
		});
		dialog.show();
	}

	function format_result_score(row) {
		var totalScore = row.total_score;
		var maximumScore = row.maximum_score;
		if (totalScore !== null && totalScore !== undefined && maximumScore) {
			return `${totalScore}/${maximumScore}`;
		}
		if (totalScore !== null && totalScore !== undefined) {
			return String(totalScore);
		}
		return "-";
	}

	function bind_result_load_more(count) {
		$("#result-load-more").remove();
		if (count < pageSize) return;

		$("#result-section .portal-panel").append(`
			<div class="mt-2 text-center">
				<button type="button" class="portal-btn portal-btn-ghost" id="result-load-more">Load more</button>
			</div>
		`);

		$("#result-load-more").off('click').on('click', function () {
			resultOffset += pageSize;
			load_results();
		});
	}

	function load_bulk_assessments() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_bulk_assessments",
			args: {
				student_group: filterState.student_group,
				student: filterState.student,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				render_bulk_assessments(message.records || [], message.needs_student_group);
			},
			error: function () {
				render_bulk_assessments([]);
				frappe.msgprint("Unable to load bulk assessments.");
			}
		});
	}

	function render_bulk_assessments(records, needsStudentGroup) {
		var $body = $("#instructor-bulk-assessment-body");
		$body.empty();

		if (!records.length) {
			$body.append(`
				<tr>
					<td colspan="7" class="empty-state">${needsStudentGroup ? "Select a Student Group to load bulk assessment students." : "No bulk assessment students found."}</td>
				</tr>
			`);
			bind_bulk_assessment_actions();
			return;
		}

		records.forEach(function (row) {
			var studentLink = row.student
				? `<a href="/app/student/${frappe.utils.escape_html(row.student)}">${frappe.utils.escape_html(row.student)}</a>`
				: "";
			var groupLink = row.student_group
				? `<a href="/app/student-group/${frappe.utils.escape_html(row.student_group)}">${frappe.utils.escape_html(row.student_group)}</a>`
				: "";
			var courseLink = row.course
				? `<a href="/app/course/${frappe.utils.escape_html(row.course)}">${frappe.utils.escape_html(row.course)}</a>`
				: "";
			var planLink = row.assessment_plan
				? `<a href="/app/assessment-plan/${frappe.utils.escape_html(row.assessment_plan)}">${frappe.utils.escape_html(row.assessment_plan)}</a>`
				: `<span class="text-muted">No submitted plan</span>`;
			var resultLink = row.assessment_result
				? `<a href="/app/assessment-result/${frappe.utils.escape_html(row.assessment_result)}">${frappe.utils.escape_html(row.assessment_result)}</a>`
				: `<span class="text-muted">Pending</span>`;
			var statusLabel = row.assessment_result ? "Submitted" : row.ready ? "Ready" : "Needs Plan";
			var statusClass = row.assessment_result || row.ready ? "pass" : "pending";
			var actionCell = row.assessment_result
				? `<a href="/app/assessment-result/${frappe.utils.escape_html(row.assessment_result)}">View</a>`
				: `
					<button type="button"
						class="portal-btn portal-btn-primary bulk-row-result-btn"
						data-student="${frappe.utils.escape_html(row.student || "")}"
						data-student-name="${frappe.utils.escape_html(row.student_name || "")}"
						data-student-group="${frappe.utils.escape_html(row.student_group || "")}"
						data-course="${frappe.utils.escape_html(row.course || "")}"
						data-assessment-plan="${frappe.utils.escape_html(row.assessment_plan || "")}">
						Create
					</button>
				`;

			$body.append(`
				<tr>
					<td>
						<div class="data-title">${studentLink}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
					</td>
					<td><div class="data-title">${groupLink}</div></td>
					<td><div class="data-title">${courseLink}</div></td>
					<td><div class="data-title">${planLink}</div></td>
					<td><div class="data-title">${resultLink}</div></td>
					<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
					<td>${actionCell}</td>
				</tr>
			`);
		});

		bind_bulk_assessment_actions();
	}

	function reset_form_section_offsets() {
		Object.keys(formSectionOffsets).forEach(function (key) {
			formSectionOffsets[key] = 0;
		});
	}

	function instructor_form_section_config() {
		return {
			resit: {
				bodyId: "instructor-resit-body",
				sectionId: "resit-section",
				emptyMessage: "No resit checklists found.",
				renderRow: render_resit_row
			},
			assessor_checklist: {
				bodyId: "instructor-assessor-checklist-body",
				sectionId: "assessor-checklist-section",
				emptyMessage: "No course assessor checklists found for your student groups.",
				renderRow: render_assessor_checklist_row
			},
			safety_briefing: {
				bodyId: "instructor-safety-briefing-body",
				sectionId: "safety-briefing-section",
				emptyMessage: "No student groups found for safety briefing tracking.",
				renderRow: render_safety_briefing_group_row
			},
			wms_pretest: {
				bodyId: "instructor-wms-pretest-body",
				sectionId: "wms-pretest-section",
				emptyMessage: "No WMS pretests found.",
				renderRow: render_wms_pretest_row
			},
			adsd_pretest: {
				bodyId: "instructor-adsd-pretest-body",
				sectionId: "adsd-pretest-section",
				emptyMessage: "No ADSD pretests found.",
				renderRow: render_adsd_pretest_row
			}
		};
	}

	function init_instructor_form_actions() {
		$(".instructor-form-new-btn").off("click").on("click", function () {
			open_instructor_form($(this).data("form-key"));
		});
	}

	function open_instructor_form(formKey) {
		if (formKey === "assessor_checklist") {
			open_assessor_checklist_dialog({
				student_group: filterState.student_group || "",
				course: filterState.course || ""
			});
			return;
		}
		if (formKey === "safety_briefing") {
			open_safety_briefing_dialog({
				student_group: filterState.student_group || ""
			});
			return;
		}

		var routes = {
			resit: { route: "Form", doctype: "NYC Reassessment Checklist" },
			wms_pretest: { route: "Form", doctype: "English Proficiency Test" },
			adsd_pretest: { route: "Form", doctype: "Pre Test ADSD" }
		};
		var target = routes[formKey];
		if (!target) return;

		frappe.route_options = {};
		if (filterState.student_group) {
			frappe.route_options.student_group = filterState.student_group;
		}
		if (filterState.course) {
			frappe.route_options.course = filterState.course;
		}
		if (filterState.student) {
			frappe.route_options.student = filterState.student;
		}

		if (target.route === "Form") {
			frappe.set_route("Form", target.doctype);
			return;
		}
		frappe.set_route(target.route);
	}

	function guard_existing_course_form(form_kind, student_group, form_type, on_allowed) {
		if (!student_group || !form_type) {
			on_allowed();
			return;
		}
		frappe.call({
			method: "numerouno.numerouno.utils.form_duplicate_guard.check_existing_course_form",
			args: {
				form_kind: form_kind,
				student_group: student_group,
				form_type: form_type
			},
			freeze: true,
			callback: function (r) {
				if (r.exc) return;
				if (r.message && r.message.exists) {
					var label = form_kind === "safety_briefing" ? __("Safety Briefing") : __("Course Assessor Checklist");
					frappe.msgprint({
						title: __("{0} Already Exists", [label]),
						indicator: "orange",
						message:
							"<p>" +
							__("A form already exists for this student group ({0}).", [r.message.name]) +
							"</p><p><a class='btn btn-primary btn-sm' href='" +
							frappe.utils.escape_html(r.message.url) +
							"'>" +
							__("Open {0}", [r.message.name]) +
							"</a></p>"
					});
					return;
				}
				on_allowed();
			}
		});
	}

	function open_assessor_checklist_dialog(defaults) {
		defaults = defaults || {};
		var typeOptions = [
			"Basic H2S", "BOSIET EBS", "TBOSIET", "FOET EBS", "T FOET",
			"HUET EBS", "THUET", "Gas Monitor", "AGT", "TSbB Initial", "TSbB Further"
		].join("\n");
		var guessed = guess_assessor_checklist_type_for_course(defaults.course || filterState.course || "");

		var dialog = new frappe.ui.Dialog({
			title: __("Create Course Assessor Checklist"),
			fields: [
				{
					fieldtype: "Select",
					fieldname: "checklist_type",
					label: __("Checklist Type / Course"),
					options: typeOptions,
					default: defaults.checklist_type || guessed || "TBOSIET",
					reqd: 1
				},
				{
					fieldtype: "Link",
					fieldname: "student_group",
					label: __("Student Group"),
					options: "Student Group",
					default: defaults.student_group || filterState.student_group || "",
					get_query: function () {
						return {
							query: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_student_groups"
						};
					}
				},
				{
					fieldtype: "HTML",
					fieldname: "help_html",
					options: `<p class="text-muted" style="margin:0;">${__(
						"Opens the official NUTC-P14-F01 Word-style checklist for this course type."
					)}</p>`
				}
			],
			primary_action_label: __("Open Form"),
			primary_action: function (values) {
				if (!values.checklist_type) {
					frappe.msgprint(__("Select a Checklist Type"));
					return;
				}
				guard_existing_course_form(
					"assessor_checklist",
					values.student_group,
					values.checklist_type,
					function () {
						dialog.hide();
						frappe.route_options = {
							checklist_type: values.checklist_type,
							student_group: values.student_group || null
						};
						frappe.set_route("course-assessor-checklist-form");
					}
				);
			}
		});

		dialog.fields_dict.student_group.df.onchange = function () {
			var group = dialog.get_value("student_group");
			if (!group || dialog.get_value("checklist_type")) {
				return;
			}
			frappe.db.get_value("Student Group", group, "course").then(function (r) {
				var course = (r.message || {}).course || "";
				var next = guess_assessor_checklist_type_for_course(course);
				if (next) {
					dialog.set_value("checklist_type", next);
				}
			});
		};

		dialog.show();
	}

	function guess_assessor_checklist_type_for_course(course) {
		var courseUpper = (course || "").toUpperCase();
		if (!courseUpper) return "";
		var hints = [
			["Basic H2S", ["BASIC H2S", "H2S", "OPITO H2S"]],
			["TBOSIET", ["TBOSIET", "T BOSIET", "TROPICAL BOSIET"]],
			["TSbB Initial", ["TSBB INITIAL", "T SBB INITIAL"]],
			["TSbB Further", ["TSBB FURTHER", "T SBB FURTHER"]],
			["TSbB Initial", ["TSBB", "T SBB"]],
			["T FOET", ["TFOET", "T FOET", "TROPICAL FOET"]],
			["THUET", ["THUET", "T HUET"]],
			["BOSIET EBS", ["BOSIET EBS", "BOSIET"]],
			["FOET EBS", ["FOET EBS", "FOET"]],
			["HUET EBS", ["HUET EBS", "HUET"]],
			["Gas Monitor", ["GAS MONITOR"]],
			["AGT", ["AGT", "AUTHORISED GAS"]]
		];
		for (var i = 0; i < hints.length; i++) {
			var type = hints[i][0];
			var keywords = hints[i][1];
			for (var j = 0; j < keywords.length; j++) {
				if (courseUpper.indexOf(keywords[j]) !== -1) {
					return type;
				}
			}
		}
		return "";
	}

	function load_all_instructor_forms() {
		Object.keys(formSectionOffsets).forEach(function (formKey) {
			if (formKey === "safety_briefing") {
				return;
			}
			load_instructor_form_section(formKey);
		});
	}

	function load_instructor_form_section(formKey) {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_form_records",
			args: {
				form_key: formKey,
				limit: pageSize,
				offset: formSectionOffsets[formKey] || 0,
				student_group: filterState.student_group,
				student: filterState.student,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				render_instructor_form_section(
					formKey,
					message.records || [],
					(formSectionOffsets[formKey] || 0) > 0
				);
			},
			error: function () {
				render_instructor_form_section(formKey, [], false);
				frappe.msgprint("Unable to load instructor form records.");
			}
		});
	}

	function render_instructor_form_section(formKey, records, append) {
		var config = instructor_form_section_config()[formKey];
		if (!config) return;

		var $body = $("#" + config.bodyId);
		if (!append) {
			$body.empty();
		}

		if (!records.length) {
			if (!append) {
				$body.append(`
					<tr>
						<td colspan="7" class="empty-state">${frappe.utils.escape_html(config.emptyMessage)}</td>
					</tr>
				`);
			}
			return;
		}

		records.forEach(function (row) {
			$body.append(config.renderRow(row));
		});

		bind_instructor_form_load_more(formKey, records.length);
	}

	function bind_instructor_form_load_more(formKey, count) {
		var config = instructor_form_section_config()[formKey];
		if (!config) return;

		var loadMoreId = formKey.replace(/_/g, "-") + "-load-more";
		$("#" + loadMoreId).remove();
		if (count < pageSize) return;

		$("#" + config.sectionId + " .portal-panel").append(`
			<div class="mt-2 text-center">
				<button type="button" class="portal-btn portal-btn-ghost instructor-form-load-more" id="${loadMoreId}" data-form-key="${formKey}">Load more</button>
			</div>
		`);

		$("#" + loadMoreId).off("click").on("click", function () {
			formSectionOffsets[formKey] = (formSectionOffsets[formKey] || 0) + pageSize;
			load_instructor_form_section(formKey);
		});
	}

	function render_docstatus_pill(docstatus) {
		var statusLabel = docstatus === 1 ? "Submitted" : "Draft";
		var statusClass = docstatus === 1 ? "pass" : "pending";
		return `<span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span>`;
	}

	function render_student_group_cell(student_group) {
		if (!student_group) {
			return `<span class="text-muted">-</span>`;
		}
		return `<a href="/app/student-group/${frappe.utils.escape_html(student_group)}">${frappe.utils.escape_html(student_group)}</a>`;
	}

	function render_student_cell(student, candidate_name) {
		var studentLink = student
			? `<a href="/app/student/${frappe.utils.escape_html(student)}">${frappe.utils.escape_html(student)}</a>`
			: `<span class="text-muted">-</span>`;
		var meta = candidate_name
			? `<div class="data-meta">${frappe.utils.escape_html(candidate_name)}</div>`
			: "";
		return `<div class="data-title">${studentLink}</div>${meta}`;
	}

	function render_form_actions(primaryHref, erpHref) {
		return `
			<div class="quiz-actions">
				<a class="portal-btn portal-btn-primary" href="${primaryHref}">Open</a>
				<a class="portal-btn portal-btn-ghost" href="${erpHref}">ERP View</a>
			</div>
		`;
	}

	function render_resit_row(row) {
		var docLink = `<a href="/app/nyc-reassessment-checklist/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`;
		var dateLabel = row.first_assessment_date ? frappe.datetime.str_to_user(row.first_assessment_date) : "-";
		var retestClass = row.retest_status === "Eligible" ? "pass" : row.retest_status === "Expired" ? "fail" : "pending";
		return `
			<tr>
				<td><div class="data-title">${docLink}</div></td>
				<td>${render_student_cell(row.student, row.candidate_name)}</td>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
				<td><span class="status-pill ${retestClass}">${frappe.utils.escape_html(row.retest_status || "-")}</span></td>
				<td>${render_docstatus_pill(row.docstatus)}</td>
				<td>${render_form_actions(
					"/app/nyc-reassessment-checklist/" + frappe.utils.escape_html(row.name || ""),
					"/app/nyc-reassessment-checklist/" + frappe.utils.escape_html(row.name || "")
				)}</td>
			</tr>
		`;
	}

	function render_assessor_checklist_row(row) {
		var docLink = `<a href="/app/course-assessor-checklist-form/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`;
		var dateLabel = row.assessment_date ? frappe.datetime.str_to_user(row.assessment_date) : "-";
		var formCode = row.form_code ? `<div class="data-meta">${frappe.utils.escape_html(row.form_code)}</div>` : "";
		return `
			<tr>
				<td><div class="data-title">${docLink}</div>${formCode}</td>
				<td><div class="data-title">${frappe.utils.escape_html(row.checklist_type || "-")}</div></td>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
				<td>${render_docstatus_pill(row.docstatus)}</td>
				<td>${render_form_actions(
					"/app/course-assessor-checklist-form/" + frappe.utils.escape_html(row.name || ""),
					"/app/assessor-checklist/" + frappe.utils.escape_html(row.name || "")
				)}</td>
			</tr>
		`;
	}

	function init_safety_briefing_actions() {
		$("#safety-briefing-new-btn").off("click").on("click", function () {
			open_safety_briefing_dialog();
		});
	}

	function load_safety_briefing_groups() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_safety_briefing_group_status",
			args: {
				student_group: filterState.student_group,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				safetyBriefingTypes = message.briefing_types || [];
				render_safety_briefing_summary(message.summary || {});
				render_safety_briefing_groups(message.groups || []);
			},
			error: function () {
				render_safety_briefing_summary({});
				render_safety_briefing_groups([]);
				frappe.msgprint("Unable to load safety briefing group status.");
			}
		});
	}

	function render_safety_briefing_summary(summary) {
		$("#sb-metric-total").text(summary.total || 0);
		$("#sb-metric-pending").text(summary.pending || 0);
		$("#sb-metric-draft").text(summary.draft || 0);
		$("#sb-metric-submitted").text(summary.submitted || 0);
	}

	function render_safety_briefing_groups(rows) {
		var $body = $("#instructor-safety-briefing-body");
		$body.empty();
		if (!rows.length) {
			$body.append(`
				<tr>
					<td colspan="7" class="empty-state">No student groups found for your filters.</td>
				</tr>
			`);
			return;
		}
		rows.forEach(function (row) {
			$body.append(render_safety_briefing_group_row(row));
		});
		bind_safety_briefing_group_actions();
	}

	function render_safety_briefing_group_row(row) {
		var status = row.status || "pending";
		var statusLabel = status === "submitted" ? "Submitted" : status === "draft" ? "Draft" : "Pending";
		var statusClass = status === "submitted" ? "pass" : status === "draft" ? "pending" : "fail";
		var briefingType = row.briefing_type || row.expected_briefing_type || "-";
		var dateLabel = row.briefing_date ? frappe.datetime.str_to_user(row.briefing_date) : "-";
		var briefingCell = row.briefing_name
			? `<a href="/app/safety-briefing-form/${frappe.utils.escape_html(row.briefing_name)}">${frappe.utils.escape_html(row.briefing_name)}</a>`
			: `<span class="data-meta">Not started</span>`;
		var actionCell = render_safety_briefing_action(row);

		return `
			<tr>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(row.course || "-")}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(briefingType)}</div></td>
				<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
				<td>${briefingCell}</td>
				<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
				<td>${actionCell}</td>
			</tr>
		`;
	}

	function render_safety_briefing_action(row) {
		if (row.briefing_name) {
			var label = row.status === "submitted" ? "View" : "Continue";
			return `
				<div class="quiz-actions">
					<button type="button" class="portal-btn portal-btn-primary safety-briefing-open-btn"
						data-docname="${frappe.utils.escape_html(row.briefing_name)}">${label}</button>
					${row.status === "submitted" ? "" : `<button type="button" class="portal-btn portal-btn-ghost safety-briefing-new-for-group-btn"
						data-student-group="${frappe.utils.escape_html(row.student_group || "")}"
						data-briefing-type="${frappe.utils.escape_html(row.expected_briefing_type || row.briefing_type || "")}">New</button>`}
				</div>
			`;
		}
		return `
			<button type="button" class="portal-btn portal-btn-primary safety-briefing-new-for-group-btn"
				data-student-group="${frappe.utils.escape_html(row.student_group || "")}"
				data-briefing-type="${frappe.utils.escape_html(row.expected_briefing_type || "")}">
				Start Briefing
			</button>
		`;
	}

	function bind_safety_briefing_group_actions() {
		$(".safety-briefing-open-btn").off("click").on("click", function () {
			var docname = $(this).data("docname");
			if (docname) {
				frappe.set_route("safety-briefing-form", docname);
			}
		});
		$(".safety-briefing-new-for-group-btn").off("click").on("click", function () {
			open_safety_briefing_dialog({
				student_group: $(this).data("student-group"),
				briefing_type: $(this).data("briefing-type")
			});
		});
	}

	function init_lv_practical_actions() {
		$("#lv-practical-open-btn").off("click").on("click", function () {
			open_lv_practical_form(filterState.student_group);
		});
	}

	function load_lv_practical_groups() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_lv_practical_group_status",
			args: {
				student_group: filterState.student_group,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				render_lv_practical_summary(message.summary || {});
				render_lv_practical_groups(message.groups || []);
			},
			error: function () {
				render_lv_practical_summary({});
				render_lv_practical_groups([]);
				frappe.msgprint("Unable to load LV Practical Assessment group status.");
			}
		});
	}

	function render_lv_practical_summary(summary) {
		$("#lv-metric-total").text(summary.total || 0);
		$("#lv-metric-pending").text(summary.pending || 0);
		$("#lv-metric-draft").text(summary.draft || 0);
		$("#lv-metric-submitted").text(summary.submitted || 0);
	}

	function render_lv_practical_groups(rows) {
		var $body = $("#instructor-lv-practical-body");
		$body.empty();
		if (!rows.length) {
			$body.append(`
				<tr>
					<td colspan="8" class="empty-state">No student groups found for your filters.</td>
				</tr>
			`);
			return;
		}
		rows.forEach(function (row) {
			$body.append(render_lv_practical_group_row(row));
		});
		bind_lv_practical_group_actions();
	}

	function render_lv_practical_group_row(row) {
		var status = row.status || "pending";
		var statusLabel = status === "submitted" ? "Complete" : status === "draft" ? "In Progress" : "Not Started";
		var statusClass = status === "submitted" ? "pass" : status === "draft" ? "pending" : "fail";
		var actionLabel = status === "submitted" ? "View" : status === "draft" ? "Continue" : "Open Assessment";

		return `
			<tr>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(row.course || "-")}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.learners || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.started || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.submitted || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.pending || 0))}</div></td>
				<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
				<td>
					<button type="button" class="portal-btn portal-btn-primary lv-practical-open-btn"
						data-student-group="${frappe.utils.escape_html(row.student_group || "")}">
						${frappe.utils.escape_html(actionLabel)}
					</button>
				</td>
			</tr>
		`;
	}

	function bind_lv_practical_group_actions() {
		$(".lv-practical-open-btn").off("click").on("click", function () {
			open_lv_practical_form($(this).data("student-group"));
		});
	}

	function open_lv_practical_form(student_group) {
		frappe.route_options = frappe.route_options || {};
		if (student_group) {
			frappe.route_options.student_group = student_group;
		}
		frappe.set_route("lv-practical-assessment-form");
	}

	function init_off_road_practical_actions() {
		$("#off-road-practical-open-btn").off("click").on("click", function () {
			open_off_road_practical_form(filterState.student_group);
		});
	}

	function load_off_road_practical_groups() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_off_road_practical_group_status",
			args: {
				student_group: filterState.student_group,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				render_off_road_practical_summary(message.summary || {});
				render_off_road_practical_groups(message.groups || []);
			},
			error: function () {
				render_off_road_practical_summary({});
				render_off_road_practical_groups([]);
				frappe.msgprint("Unable to load Off Road Practical Assessment group status.");
			}
		});
	}

	function render_off_road_practical_summary(summary) {
		$("#off-road-metric-total").text(summary.total || 0);
		$("#off-road-metric-pending").text(summary.pending || 0);
		$("#off-road-metric-draft").text(summary.draft || 0);
		$("#off-road-metric-submitted").text(summary.submitted || 0);
	}

	function render_off_road_practical_groups(rows) {
		var $body = $("#instructor-off-road-practical-body");
		$body.empty();
		if (!rows.length) {
			$body.append(`
				<tr>
					<td colspan="8" class="empty-state">No student groups found for your filters.</td>
				</tr>
			`);
			return;
		}
		rows.forEach(function (row) {
			$body.append(render_off_road_practical_group_row(row));
		});
		bind_off_road_practical_group_actions();
	}

	function render_off_road_practical_group_row(row) {
		var status = row.status || "pending";
		var statusLabel = status === "submitted" ? "Complete" : status === "draft" ? "In Progress" : "Not Started";
		var statusClass = status === "submitted" ? "pass" : status === "draft" ? "pending" : "fail";
		var actionLabel = status === "submitted" ? "View" : status === "draft" ? "Continue" : "Open Assessment";

		return `
			<tr>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(row.course || "-")}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.learners || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.started || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.submitted || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.pending || 0))}</div></td>
				<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
				<td>
					<button type="button" class="portal-btn portal-btn-primary off-road-practical-open-btn"
						data-student-group="${frappe.utils.escape_html(row.student_group || "")}">
						${frappe.utils.escape_html(actionLabel)}
					</button>
				</td>
			</tr>
		`;
	}

	function bind_off_road_practical_group_actions() {
		$(".off-road-practical-open-btn").off("click").on("click", function () {
			open_off_road_practical_form($(this).data("student-group"));
		});
	}

	function open_off_road_practical_form(student_group) {
		frappe.route_options = frappe.route_options || {};
		if (student_group) {
			frappe.route_options.student_group = student_group;
		}
		frappe.set_route("off-road-practical-assessment-form");
	}

	function init_rospa_practical_actions() {
		$("#rospa-practical-open-btn").off("click").on("click", function () {
			open_rospa_practical_form(filterState.student_group);
		});
	}

	function load_rospa_practical_groups() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_rospa_practical_group_status",
			args: {
				student_group: filterState.student_group,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				render_rospa_practical_summary(message.summary || {});
				render_rospa_practical_groups(message.groups || []);
			},
			error: function () {
				render_rospa_practical_summary({});
				render_rospa_practical_groups([]);
				frappe.msgprint("Unable to load ROSPA Practical Assessment group status.");
			}
		});
	}

	function render_rospa_practical_summary(summary) {
		$("#rospa-metric-total").text(summary.total || 0);
		$("#rospa-metric-pending").text(summary.pending || 0);
		$("#rospa-metric-draft").text(summary.draft || 0);
		$("#rospa-metric-submitted").text(summary.submitted || 0);
	}

	function render_rospa_practical_groups(rows) {
		var $body = $("#instructor-rospa-practical-body");
		$body.empty();
		if (!rows.length) {
			$body.append(`
				<tr>
					<td colspan="8" class="empty-state">No student groups found for your filters.</td>
				</tr>
			`);
			return;
		}
		rows.forEach(function (row) {
			$body.append(render_rospa_practical_group_row(row));
		});
		bind_rospa_practical_group_actions();
	}

	function render_rospa_practical_group_row(row) {
		var status = row.status || "pending";
		var statusLabel = status === "submitted" ? "Complete" : status === "draft" ? "In Progress" : "Not Started";
		var statusClass = status === "submitted" ? "pass" : status === "draft" ? "pending" : "fail";
		var actionLabel = status === "submitted" ? "View" : status === "draft" ? "Continue" : "Open Assessment";

		return `
			<tr>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(row.course || "-")}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.learners || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.started || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.submitted || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.pending || 0))}</div></td>
				<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
				<td>
					<button type="button" class="portal-btn portal-btn-primary rospa-practical-open-btn"
						data-student-group="${frappe.utils.escape_html(row.student_group || "")}">
						${frappe.utils.escape_html(actionLabel)}
					</button>
				</td>
			</tr>
		`;
	}

	function bind_rospa_practical_group_actions() {
		$(".rospa-practical-open-btn").off("click").on("click", function () {
			open_rospa_practical_form($(this).data("student-group"));
		});
	}

	function open_rospa_practical_form(student_group) {
		frappe.route_options = frappe.route_options || {};
		if (student_group) {
			frappe.route_options.student_group = student_group;
		}
		frappe.set_route("rospa-practical-assessment-form");
	}

	function init_rospa_learning_outcome_actions() {
		$("#rospa-learning-outcome-open-btn").off("click").on("click", function () {
			open_rospa_learning_outcome_form(filterState.student_group);
		});
	}

	function load_rospa_learning_outcome_groups() {
		frappe.call({
			method: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_rospa_learning_outcome_group_status",
			args: {
				student_group: filterState.student_group,
				course: filterState.course,
				instructor: filterState.instructor
			},
			callback: function (r) {
				var message = r.message || {};
				render_rospa_learning_outcome_summary(message.summary || {});
				render_rospa_learning_outcome_groups(message.groups || []);
			},
			error: function () {
				render_rospa_learning_outcome_summary({});
				render_rospa_learning_outcome_groups([]);
				frappe.msgprint("Unable to load ROSPA Learning Outcome Assessment group status.");
			}
		});
	}

	function render_rospa_learning_outcome_summary(summary) {
		$("#rlo-metric-total").text(summary.total || 0);
		$("#rlo-metric-pending").text(summary.pending || 0);
		$("#rlo-metric-draft").text(summary.draft || 0);
		$("#rlo-metric-submitted").text(summary.submitted || 0);
	}

	function render_rospa_learning_outcome_groups(rows) {
		var $body = $("#instructor-rospa-learning-outcome-body");
		$body.empty();
		if (!rows.length) {
			$body.append(`
				<tr>
					<td colspan="8" class="empty-state">No student groups found for your filters.</td>
				</tr>
			`);
			return;
		}
		rows.forEach(function (row) {
			$body.append(render_rospa_learning_outcome_group_row(row));
		});
		bind_rospa_learning_outcome_group_actions();
	}

	function render_rospa_learning_outcome_group_row(row) {
		var status = row.status || "pending";
		var statusLabel = status === "submitted" ? "Complete" : status === "draft" ? "In Progress" : "Not Started";
		var statusClass = status === "submitted" ? "pass" : status === "draft" ? "pending" : "fail";
		var actionLabel = status === "submitted" ? "View" : status === "draft" ? "Continue" : "Open Assessment";

		return `
			<tr>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(row.course || "-")}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.learners || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.started || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.submitted || 0))}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(String(row.pending || 0))}</div></td>
				<td><span class="status-pill ${statusClass}">${frappe.utils.escape_html(statusLabel)}</span></td>
				<td>
					<button type="button" class="portal-btn portal-btn-primary rospa-learning-outcome-open-btn"
						data-student-group="${frappe.utils.escape_html(row.student_group || "")}">
						${frappe.utils.escape_html(actionLabel)}
					</button>
				</td>
			</tr>
		`;
	}

	function bind_rospa_learning_outcome_group_actions() {
		$(".rospa-learning-outcome-open-btn").off("click").on("click", function () {
			open_rospa_learning_outcome_form($(this).data("student-group"));
		});
	}

	function open_rospa_learning_outcome_form(student_group) {
		frappe.route_options = frappe.route_options || {};
		if (student_group) {
			frappe.route_options.student_group = student_group;
		}
		frappe.set_route("rospa-learning-outcome-form");
	}

	function open_safety_briefing_dialog(defaults) {
		defaults = defaults || {};
		var briefingOptions = (safetyBriefingTypes.length ? safetyBriefingTypes : [
			"Basic H2S", "TBOSIET", "TSbB", "TFOET", "THUET", "BOSIET EBS", "FOET EBS", "HUET EBS"
		]).join("\n");

		var dialog = new frappe.ui.Dialog({
			title: __("Create Safety Briefing"),
			fields: [
				{
					fieldtype: "Link",
					fieldname: "student_group",
					label: __("Student Group"),
					options: "Student Group",
					default: defaults.student_group || filterState.student_group || "",
					reqd: 1,
					get_query: function () {
						return {
							query: "numerouno.numerouno.page.instructor_portal.instructor_portal.get_instructor_student_groups"
						};
					}
				},
				{
					fieldtype: "Select",
					fieldname: "briefing_type",
					label: __("Briefing Type"),
					options: briefingOptions,
					default: defaults.briefing_type || "",
					reqd: 1
				},
				{
					fieldtype: "HTML",
					fieldname: "help_html",
					options: `<p class="text-muted" style="margin:0;">${__(
						"You will open the official briefing template to sign, tick checkboxes, and complete the form for this student group."
					)}</p>`
				}
			],
			primary_action_label: __("Open Briefing Form"),
			primary_action: function (values) {
				if (!values.briefing_type) {
					frappe.msgprint(__("Select a Briefing Type"));
					return;
				}
				guard_existing_course_form(
					"safety_briefing",
					values.student_group,
					values.briefing_type,
					function () {
						dialog.hide();
						frappe.route_options = {
							student_group: values.student_group,
							briefing_type: values.briefing_type
						};
						frappe.set_route("safety-briefing-form");
					}
				);
			}
		});

		dialog.fields_dict.student_group.df.onchange = function () {
			var group = dialog.get_value("student_group");
			if (!group || dialog.get_value("briefing_type")) {
				return;
			}
			frappe.db.get_value("Student Group", group, "course").then(function (r) {
				var course = (r.message || {}).course || "";
				var guessed = guess_briefing_type_for_course(course);
				if (guessed) {
					dialog.set_value("briefing_type", guessed);
				}
			});
		};

		if (defaults.student_group && !defaults.briefing_type) {
			frappe.db.get_value("Student Group", defaults.student_group, "course").then(function (r) {
				var guessed = guess_briefing_type_for_course((r.message || {}).course || "");
				if (guessed) {
					dialog.set_value("briefing_type", guessed);
				}
			});
		}

		dialog.show();
	}

	function guess_briefing_type_for_course(course) {
		var courseUpper = (course || "").toUpperCase();
		if (!courseUpper) return "";
		var hints = [
			["Basic H2S", ["BASIC H2S", "H2S", "OPITO H2S"]],
			["TBOSIET", ["TBOSIET", "T BOSIET", "TROPICAL BOSIET"]],
			["TSbB", ["TSBB", "T SBB"]],
			["TFOET", ["TFOET", "T FOET", "TROPICAL FOET"]],
			["THUET", ["THUET", "T HUET"]],
			["BOSIET EBS", ["BOSIET EBS", "BOSIET"]],
			["FOET EBS", ["FOET EBS", "FOET"]],
			["HUET EBS", ["HUET EBS", "HUET"]]
		];
		for (var i = 0; i < hints.length; i++) {
			var type = hints[i][0];
			var keywords = hints[i][1];
			for (var j = 0; j < keywords.length; j++) {
				if (courseUpper.indexOf(keywords[j]) !== -1) {
					return type;
				}
			}
		}
		return "";
	}

	function render_safety_briefing_row(row) {
		var briefingLink = `<a href="/app/safety-briefing-form/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`;
		var dateLabel = row.briefing_date ? frappe.datetime.str_to_user(row.briefing_date) : "-";
		var modifiedLabel = row.modified ? frappe.datetime.str_to_user(row.modified) : "-";
		var formCode = row.form_code ? `<div class="data-meta">${frappe.utils.escape_html(row.form_code)}</div>` : "";
		return `
			<tr>
				<td><div class="data-title">${briefingLink}</div>${formCode}</td>
				<td><div class="data-title">${frappe.utils.escape_html(row.briefing_type || "-")}</div></td>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
				<td>${render_docstatus_pill(row.docstatus)}</td>
				<td><div class="data-title">${frappe.utils.escape_html(modifiedLabel)}</div></td>
				<td>${render_form_actions(
					"/app/safety-briefing-form/" + frappe.utils.escape_html(row.name || ""),
					"/app/safety-briefing/" + frappe.utils.escape_html(row.name || "")
				)}</td>
			</tr>
		`;
	}

	function render_wms_pretest_row(row) {
		var docLink = `<a href="/app/english-proficiency-test/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`;
		var dateLabel = row.date_of_training ? frappe.datetime.str_to_user(row.date_of_training) : "-";
		var resultClass = row.result === "Pass" ? "pass" : row.result === "Fail" ? "fail" : "pending";
		var scoreMeta = row.score ? `<div class="data-meta">${frappe.utils.escape_html(row.score)}</div>` : "";
		var resultLabel = row.result || "-";
		if (row.score && row.result) {
			resultLabel = row.score + " " + row.result;
		} else if (row.score && !row.result) {
			resultLabel = row.score;
		}
		var companyMeta = row.company_name
			? `<div class="data-meta">${frappe.utils.escape_html(row.company_name)}</div>`
			: "";
		var groupLabel = row.student_group
			? render_student_group_cell(row.student_group)
			: `<span class="data-meta">Guest portal</span>`;
		return `
			<tr>
				<td><div class="data-title">${docLink}</div>${scoreMeta}</td>
				<td>${render_student_cell(row.student, row.candidate_name)}${companyMeta}</td>
				<td><div class="data-title">${groupLabel}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
				<td><span class="status-pill ${resultClass}">${frappe.utils.escape_html(resultLabel)}</span></td>
				<td>${render_docstatus_pill(row.docstatus)}</td>
				<td>${render_form_actions(
					"/app/english-proficiency-test/" + frappe.utils.escape_html(row.name || ""),
					"/app/english-proficiency-test/" + frappe.utils.escape_html(row.name || "")
				)}</td>
			</tr>
		`;
	}

	function render_adsd_pretest_row(row) {
		var docLink = `<a href="/app/pre-test-adsd/${frappe.utils.escape_html(row.name)}">${frappe.utils.escape_html(row.name)}</a>`;
		var dateLabel = row.test_date ? frappe.datetime.str_to_user(row.test_date) : "-";
		var resultClass = row.result === "Pass" ? "pass" : row.result === "Fail" ? "fail" : "pending";
		var scoreMeta = row.score ? `<div class="data-meta">Score: ${frappe.utils.escape_html(row.score)}</div>` : "";
		return `
			<tr>
				<td><div class="data-title">${docLink}</div>${scoreMeta}</td>
				<td>${render_student_cell(row.student, row.candidate_name)}</td>
				<td><div class="data-title">${render_student_group_cell(row.student_group)}</div></td>
				<td><div class="data-title">${frappe.utils.escape_html(dateLabel)}</div></td>
				<td><span class="status-pill ${resultClass}">${frappe.utils.escape_html(row.result || "-")}</span></td>
				<td>${render_docstatus_pill(row.docstatus)}</td>
				<td>${render_form_actions(
					"/app/pre-test-adsd/" + frappe.utils.escape_html(row.name || ""),
					"/app/pre-test-adsd/" + frappe.utils.escape_html(row.name || "")
				)}</td>
			</tr>
		`;
	}

	function bind_bulk_assessment_actions() {
		$(".bulk-row-result-btn").off("click").on("click", function () {
			var $button = $(this);
			show_bulk_row_result_dialog({
				student: $button.data("student"),
				student_name: $button.data("student-name"),
				student_group: $button.data("student-group"),
				course: $button.data("course"),
				assessment_plan: $button.data("assessment-plan")
			});
		});
	}

	function show_bulk_row_result_dialog(row) {
		var dialog = new frappe.ui.Dialog({
			title: "Create Assessment Result",
			fields: [
				{
					fieldtype: "HTML",
					options: `
						<div class="data-title">${frappe.utils.escape_html(row.student || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_name || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.student_group || "")}</div>
						<div class="data-meta">${frappe.utils.escape_html(row.course || "")}</div>
						<div class="data-meta">Assessment Plan: ${frappe.utils.escape_html(row.assessment_plan || "No submitted plan")}</div>
					`
				},
				{
					label: "Result",
					fieldname: "result_status",
					fieldtype: "Select",
					options: "Pass\nFail",
					default: "Pass",
					reqd: 1
				}
			],
			primary_action_label: "Submit",
			primary_action: function (values) {
				frappe.call({
					method: "numerouno.numerouno.page.instructor_portal.instructor_portal.submit_instructor_bulk_assessment_rows",
					args: {
						results_data: [
							{
								student_group: row.student_group,
								student: row.student,
								result_status: values.result_status
							}
						],
						instructor: filterState.instructor
					},
					freeze: true,
					freeze_message: "Submitting assessment result...",
					callback: function (r) {
						if (r.exc) {
							return;
						}
						var message = r.message || {};
						dialog.hide();
						frappe.show_alert({
							message: `Created ${((message.created || []).length)} result(s), skipped ${((message.skipped || []).length)}.`,
							indicator: "green"
						});
						quizOffset = 0;
						resultOffset = 0;
						load_quiz_status();
						load_results();
						load_bulk_assessments();
					}
				});
			}
		});
		dialog.show();
	}

	function render_metrics(attendance, cards, attendanceTotal, presentTotal, cardsTotal) {
		var presentCount = attendance.filter(function (row) {
			return row.status === "Present";
		}).length;

		$("#metric-attendance").text(attendanceTotal || attendance.length);
		$("#metric-present").text(presentTotal || presentCount);
		$("#metric-cards").text(cardsTotal || cards.length);
	}

	function bind_attendance_load_more(count) {
		$("#attendance-load-more").remove();
		if (count < pageSize) return;

		$("#attendance-section .portal-panel").append(`
			<div class="mt-2 text-center">
				<button type="button" class="portal-btn portal-btn-ghost" id="attendance-load-more">Load more</button>
			</div>
		`);

		$("#attendance-load-more").off('click').on('click', function () {
			attendanceOffset += pageSize;
			load_portal_data();
		});
	}

	function bind_cards_load_more(count) {
		$("#cards-load-more").remove();
		if (count < pageSize) return;

		$("#cards-section .portal-panel").append(`
			<div class="mt-2 text-center">
				<button type="button" class="portal-btn portal-btn-ghost" id="cards-load-more">Load more</button>
			</div>
		`);

		$("#cards-load-more").off('click').on('click', function () {
			cardsOffset += pageSize;
			load_portal_data();
		});
	}

	function init_signature_canvases(prefix) {
		$(`canvas[id^="${prefix}"]`).each(function () {
			var canvas = this;
			var ctx = canvas.getContext('2d');
			var drawing = false;

			// Helper function to get coordinates from event
			function getCoordinates(e) {
				var rect = canvas.getBoundingClientRect();
				if (e.touches && e.touches.length > 0) {
					// Touch event
					return {
						x: e.touches[0].clientX - rect.left,
						y: e.touches[0].clientY - rect.top
					};
				} else {
					// Mouse event
					return {
						x: e.offsetX || e.clientX - rect.left,
						y: e.offsetY || e.clientY - rect.top
					};
				}
			}

			// Mouse events
			canvas.addEventListener('mousedown', function (e) {
				e.preventDefault();
				drawing = true;
				var coords = getCoordinates(e);
				ctx.beginPath();
				ctx.moveTo(coords.x, coords.y);
			});
			canvas.addEventListener('mousemove', function (e) {
				if (drawing) {
					var coords = getCoordinates(e);
					ctx.lineTo(coords.x, coords.y);
					ctx.stroke();
				}
			});
			canvas.addEventListener('mouseup', function () {
				drawing = false;
			});
			canvas.addEventListener('mouseleave', function () {
				drawing = false;
			});

			// Touch events for mobile/tablet support
			canvas.addEventListener('touchstart', function (e) {
				e.preventDefault();
				drawing = true;
				var coords = getCoordinates(e);
				ctx.beginPath();
				ctx.moveTo(coords.x, coords.y);
			}, { passive: false });
			canvas.addEventListener('touchmove', function (e) {
				e.preventDefault();
				if (drawing) {
					var coords = getCoordinates(e);
					ctx.lineTo(coords.x, coords.y);
					ctx.stroke();
				}
			}, { passive: false });
			canvas.addEventListener('touchend', function (e) {
				e.preventDefault();
				drawing = false;
			}, { passive: false });
			canvas.addEventListener('touchcancel', function (e) {
				e.preventDefault();
				drawing = false;
			}, { passive: false });
		});
	}

	function is_canvas_blank(canvas) {
		var ctx = canvas.getContext('2d');
		var pixelBuffer = new Uint32Array(
			ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
		);
		return !pixelBuffer.some(function (color) {
			return color !== 0;
		});
	}

	function submit_doc(doctype, name, done) {
		frappe.call({
			method: "frappe.client.get",
			args: { doctype: doctype, name: name },
			callback: function (res) {
				frappe.call({
					method: "frappe.client.submit",
					args: { doc: res.message },
					callback: function () {
						if (done) done();
					},
					error: function () {
						frappe.msgprint("Failed to submit the document. Please try again.");
					}
				});
			}
		});
	}

	function bind_attendance_actions() {
		$('.att-clear-btn').off('click').on('click', function () {
			var name = $(this).data('name');
			var canvas = document.getElementById(`att-sign-${name}`);
			if (!canvas) return;
			var ctx = canvas.getContext('2d');
			ctx.clearRect(0, 0, canvas.width, canvas.height);
		});

		$('.att-sign-btn').off('click').on('click', function () {
			var name = $(this).data('name');
			var canvas = document.getElementById(`att-sign-${name}`);
			if (!canvas) return frappe.msgprint("Signature area not found.");

			if (is_canvas_blank(canvas)) {
				frappe.msgprint("Please draw the signature before submitting.");
				return;
			}

			var signature = canvas.toDataURL();
			frappe.call({
				method: "frappe.client.set_value",
				args: {
					doctype: "Student Attendance",
					name: name,
					fieldname: { "custom_student_signature": signature }
				},
				callback: function () {
					submit_doc("Student Attendance", name, load_portal_data);
				}
			});
		});

		$('.att-submit-btn').off('click').on('click', function () {
			var name = $(this).data('name');
			submit_doc("Student Attendance", name, load_portal_data);
		});
	}

	function bind_card_actions() {
		$('.card-clear-btn').off('click').on('click', function () {
			var name = $(this).data('name');
			var canvas = document.getElementById(`card-sign-${name}`);
			if (!canvas) return;
			var ctx = canvas.getContext('2d');
			ctx.clearRect(0, 0, canvas.width, canvas.height);
		});

		$('.card-sign-btn').off('click').on('click', function () {
			var name = $(this).data('name');
			var canvas = document.getElementById(`card-sign-${name}`);
			if (!canvas) return frappe.msgprint("Signature area not found.");

			if (is_canvas_blank(canvas)) {
				frappe.msgprint("Please draw the signature before submitting.");
				return;
			}

			var signature = canvas.toDataURL();
			frappe.call({
				method: "frappe.client.set_value",
				args: {
					doctype: "Student Card",
					name: name,
					fieldname: { "student_signature": signature }
				},
				callback: function () {
					submit_doc("Student Card", name, load_portal_data);
				}
			});
		});

		$('.card-submit-btn').off('click').on('click', function () {
			var name = $(this).data('name');
			submit_doc("Student Card", name, load_portal_data);
		});
	}
} // end _instructor_portal_boot
