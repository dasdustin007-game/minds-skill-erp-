// =========================================================================
// MINDSKILLS / MINDS TRUST ERP – COMPLETE DONOR MANAGEMENT SYSTEM
// 11 Interconnected Features on Shared Local Storage (MINDS_TRUST_ERP_DB_V4)
// No WhatsApp Integration | Email & SMS Simulation | Razorpay DEMO MODE
// =========================================================================

(function () {
  'use strict';

  const STORAGE_KEY = 'MINDS_TRUST_ERP_DB_V4';
  const dmState = {
    view: 'hub',
    search: '',
    statusFilter: 'ALL',
    projectFilter: 'ALL',
    dateFrom: '',
    dateTo: '',
    donorFilter: 'ALL',
    selectedDonorId: null,
    reconFilter: 'ALL'
  };

  // ---------- SHARED LOCAL DATABASE ADAPTER ----------
  function getDB() {
    let db = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) db = JSON.parse(raw);
    } catch (e) {
      console.warn('localStorage read warning:', e);
    }
    if (!db) {
      db = structuredClone(window.MOCK_DATABASE_SEED || {});
    }
    ensureDonorCollections(db);
    return db;
  }

  function saveDB(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      console.warn('localStorage write warning:', e);
    }
  }

  function ensureDonorCollections(db) {
    let changed = false;
    db.donors = Array.isArray(db.donors) ? db.donors : [];
    db.donations = Array.isArray(db.donations) ? db.donations : [];
    db.finance_records = Array.isArray(db.finance_records) ? db.finance_records : [];
    db.email_logs = Array.isArray(db.email_logs) ? db.email_logs : [];
    db.donor_tax_certificates = Array.isArray(db.donor_tax_certificates) ? db.donor_tax_certificates : [];

    if (!db.donor_config) {
      db.donor_config = {
        ngo_name: 'MINDS TRUST (Configure NGO Name)',
        ngo_address: 'Enter registered office address in Settings',
        ngo_email: 'accounts@example-ngo.org',
        ngo_phone: '',
        ngo_pan: '',
        ngo_80g_reg: '',
        is_sample_mode: true
      };
      changed = true;
    }

    if (!Array.isArray(db.donor_projects) || db.donor_projects.length === 0) {
      db.donor_projects = [
        { id: 1, code: 'PRJ-EDU-01', name: 'Student Education Support', target_amount: 500000, status: 'Active', description: 'Scholarships and vocational training cohorts.' },
        { id: 2, code: 'PRJ-VOC-02', name: 'Vocational Training & Skill Development', target_amount: 350000, status: 'Active', description: 'Hands-on digital and technical skill labs.' },
        { id: 3, code: 'PRJ-MED-03', name: 'Medical & Welfare Relief', target_amount: 250000, status: 'Active', description: 'Emergency healthcare and community aid.' }
      ];
      changed = true;
    }

    if (!Array.isArray(db.donor_reminders)) {
      db.donor_reminders = [];
      changed = true;
    }
    if (!Array.isArray(db.donor_communications)) {
      db.donor_communications = [];
      changed = true;
    }
    if (!Array.isArray(db.donor_demo_payments)) {
      db.donor_demo_payments = [];
      changed = true;
    }
    if (!Array.isArray(db.donor_cycles)) {
      db.donor_cycles = [];
      changed = true;
    }
    if (!Array.isArray(db.donor_birthday_gifts)) {
      db.donor_birthday_gifts = [];
      changed = true;
    }
    if (!Array.isArray(db.donor_followups)) {
      db.donor_followups = [];
      changed = true;
    }
    if (!db.donor_templates) {
      db.donor_templates = {
        payment_email: 'Dear {{name}}, this is a friendly reminder regarding your upcoming monthly contribution of ₹{{amount}} for {{project}}. Thank you for supporting our mission.',
        payment_sms: 'Reminder: Dear {{name}}, your contribution of ₹{{amount}} for {{project}} is due on {{date}}. - MINDS TRUST',
        birthday_email: 'Dear {{name}}, wishing you a very Happy Birthday! Thank you for being a valued supporter of our community.',
        birthday_sms: 'Happy Birthday {{name}}! Wishing you joy and good health. Thank you for your continued support. - MINDS TRUST'
      };
      changed = true;
    }

    // Link existing donations to projects if missing
    db.donations.forEach(don => {
      if (!don.project_id) {
        const match = db.donor_projects.find(p =>
          don.purpose_name && p.name.toLowerCase().includes(don.purpose_name.toLowerCase().split(' ')[0])
        );
        don.project_id = match ? match.id : db.donor_projects[0].id;
        changed = true;
      }
    });

    if (changed) saveDB(db);
  }

  // ---------- UTILITY HELPERS ----------
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const fmtINR = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  const todayISO = () => new Date().toISOString().slice(0, 10);

  function notify(msg, type = 'success') {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
    } else {
      alert(msg);
    }
  }

  function daysSince(dateStr) {
    if (!dateStr) return 9999;
    const d = new Date(dateStr).getTime();
    if (Number.isNaN(d)) return 9999;
    return Math.floor((Date.now() - d) / (1000 * 60 * 60 * 24));
  }

  function computeDonorMetrics(donor, db) {
    const dons = db.donations.filter(x =>
      x.donor_id === donor.id || (donor.donor_code && x.donor_code === donor.donor_code)
    );
    const total = dons.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const sortedDates = dons.map(x => x.donation_date).filter(Boolean).sort().reverse();
    const lastDate = sortedDates[0] || null;
    const days = daysSince(lastDate);

    let status = donor.archived ? 'Archived' : 'Active';
    if (!donor.archived) {
      if (dons.length === 0 || days > 180) status = 'Lapsed';
      else if (days > 90) status = 'Inactive';
      else status = 'Active';
    }

    // Engagement score (0-100)
    let score = 0;
    score += Math.min(40, dons.length * 15);
    if (days <= 30) score += 40;
    else if (days <= 90) score += 25;
    else if (days <= 180) score += 10;
    if (total >= 100000) score += 20;
    else if (total >= 25000) score += 10;
    else if (total > 0) score += 5;
    score = Math.min(100, score);

    return { donations: dons, total, count: dons.length, lastDate, daysSinceLast: days, status, score };
  }

  function getProjectName(db, projectId) {
    const p = (db.donor_projects || []).find(x => x.id === Number(projectId));
    return p ? p.name : 'General Fund';
  }

  function downloadCSV(filename, rows) {
    if (!rows.length) {
      notify('No records available to export.', 'error');
      return;
    }
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replaceAll('"', '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`Exported ${rows.length} rows to ${filename}`);
  }

  function openDMModal(title, bodyHtml) {
    if (typeof window.showModal === 'function') {
      window.showModal(title, bodyHtml);
      return;
    }
    let m = document.getElementById('dm-fallback-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'dm-fallback-modal';
      m.className = 'modal-overlay';
      document.body.appendChild(m);
    }
    m.innerHTML = `<div class="modal-card"><div class="modal-header"><h3>${esc(title)}</h3><button onclick="this.closest('.modal-overlay').remove()">✕</button></div><div class="modal-body">${bodyHtml}</div></div>`;
    m.style.display = 'flex';
  }

  function closeDMModal() {
    if (typeof window.closeModal === 'function') window.closeModal();
    const m = document.getElementById('dm-fallback-modal');
    if (m) m.remove();
  }

  // ---------- 11 FEATURE CARDS METADATA (NO WHATSAPP) ----------
  const FEATURES = [
    { id: 'donors', icon: 'groups', title: 'Donor Management', desc: 'Profiles, lifecycle tracking, engagement scores & donation history.' },
    { id: 'reminders', icon: 'notifications_active', title: 'Auto Payment Reminders', desc: 'Upcoming & overdue reminders via Email and SMS (simulated).' },
    { id: 'receipts', icon: 'receipt_long', title: '80G Receipt Automation', desc: 'Unique receipt numbers, verification & printable PDF sample receipts.' },
    { id: 'analytics', icon: 'bar_chart', title: 'Reports & Analytics', desc: 'Live KPIs, monthly/annual collections, retention & project charts.' },
    { id: 'retention', icon: 'event_repeat', title: 'Donation Reminder Hub', desc: 'Track donation anniversaries & send appreciation reminders via Email/SMS.' },
    { id: 'birthdays', icon: 'cake', title: 'Birthday Automation', desc: 'Today & upcoming birthdays, greetings & gift tracking.' },
    { id: 'gateway', icon: 'payments', title: 'Payment Gateway Integration', desc: 'Razorpay DEMO MODE workflow for simulated test payments.' },
    { id: 'export', icon: 'file_download', title: 'Export & Reconciliation', desc: 'Excel/CSV exports, matched/unmatched & duplicate detection.' },
    { id: 'projects', icon: 'workspaces', title: 'Multi-Project Support', desc: 'Manage projects, targets vs collected & project-wise reports.' },
    { id: 'cycles', icon: 'autorenew', title: 'Donation Cycle Tracking', desc: 'Monthly donation cycles, pending/missed/completed statuses.' }
  ];

  // ---------- NAVIGATION ----------
  let activeMount = null;

  window.renderDonorModuleHub = function (mount) {
    activeMount = mount || document.getElementById('portal-content-mount');
    if (!activeMount) return;
    dmState.view = 'hub';
    renderCurrentView();
  };

  window.dmNavigate = function (view, extra = {}) {
    dmState.view = view;
    if (extra.selectedDonorId !== undefined) dmState.selectedDonorId = extra.selectedDonorId;
    renderCurrentView();
  };

  function renderHeader(title, subtitle, rightHtml = '') {
    return `
      <div class="dm-header">
        <div>
          ${dmState.view !== 'hub' ? `<button class="dm-back-btn" onclick="dmNavigate('hub')"><span class="material-icons-round" style="font-size:16px;">arrow_back</span> All Donor Features</button>` : ''}
          <h1 class="dm-title">${esc(title)}</h1>
          <p class="dm-subtitle">${esc(subtitle)}</p>
        </div>
        <div class="dm-header-actions">${rightHtml}</div>
      </div>
    `;
  }

  function renderCurrentView() {
    if (!activeMount) return;
    const db = getDB();
    switch (dmState.view) {
      case 'donors': renderDonorsView(activeMount, db); break;
      case 'reminders': renderRemindersView(activeMount, db); break;
      case 'receipts': renderReceiptsView(activeMount, db); break;
      case 'analytics': renderAnalyticsView(activeMount, db); break;
      case 'retention': renderRetentionView(activeMount, db); break;
      case 'birthdays': renderBirthdaysView(activeMount, db); break;
      case 'gateway': renderGatewayView(activeMount, db); break;
      case 'export': renderExportView(activeMount, db); break;
      case 'projects': renderProjectsView(activeMount, db); break;
      case 'cycles': renderCyclesView(activeMount, db); break;
      default: renderHubView(activeMount, db); break;
    }
  }

  // ---------- HUB VIEW (4-COLUMN CARD GRID) ----------
  function renderHubView(mount, db) {
    const activeDonors = db.donors.filter(d => !d.archived);
    const totalCollected = db.donations.reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const activeProjects = db.donor_projects.filter(p => p.status === 'Active').length;
    const pendingReminders = db.donor_reminders.filter(r => r.status === 'Scheduled' || r.status === 'Overdue').length;

    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          'Donor Management System',
          'Unified local-data donor workspace with 11 interconnected features. Email/SMS run in preview/simulated mode; Razorpay runs in DEMO MODE.',
          `<button class="btn btn-primary" onclick="dmOpenAddDonorModal()"><span class="material-icons-round" style="font-size:16px;vertical-align:middle;margin-right:4px;">person_add</span> Add Donor</button>
           <button class="btn btn-secondary" onclick="dmNavigate('gateway')"><span class="material-icons-round" style="font-size:16px;vertical-align:middle;margin-right:4px;">payments</span> Demo Payment</button>`
        )}

        <div class="dm-kpi-row">
          <div class="dm-kpi-card"><div class="dm-kpi-label">Total Donors</div><div class="dm-kpi-value">${activeDonors.length}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Total Donations</div><div class="dm-kpi-value">${db.donations.length}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Total Collected</div><div class="dm-kpi-value">${fmtINR(totalCollected)}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Active Projects</div><div class="dm-kpi-value">${activeProjects}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Open Reminders</div><div class="dm-kpi-value">${pendingReminders}</div></div>
        </div>

        <div class="dm-card-grid">
          ${FEATURES.map(f => `
            <button type="button" class="dm-feature-card" onclick="dmNavigate('${f.id}')">
              <div class="dm-feature-icon"><span class="material-icons-round">${f.icon}</span></div>
              <h3 class="dm-feature-title">${esc(f.title)}</h3>
              <p class="dm-feature-desc">${esc(f.desc)}</p>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ---------- 1. DONOR MANAGEMENT ----------
  function renderDonorsView(mount, db) {
    const rows = db.donors
      .map(d => ({ d, m: computeDonorMetrics(d, db) }))
      .filter(({ d, m }) => {
        if (dmState.statusFilter !== 'ALL' && m.status !== dmState.statusFilter) return false;
        if (dmState.search) {
          const q = dmState.search.toLowerCase();
          return [d.donor_code, d.full_name, d.email, d.phone, d.donor_category].some(v => String(v || '').toLowerCase().includes(q));
        }
        return true;
      });

    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          'Donor Management',
          'Add, edit, archive or delete donors. All totals and engagement scores are calculated live from donation history.',
          `<button class="btn btn-primary" onclick="dmOpenAddDonorModal()">+ Add Donor</button>
           <button class="btn btn-secondary" onclick="dmOpenRecordDonationModal()">+ Record Donation</button>`
        )}

        <div class="dm-toolbar">
          <input type="text" class="form-control dm-search" placeholder="Search name, ID, email, phone..." value="${esc(dmState.search)}" oninput="dmSetFilter('search', this.value)">
          <select class="form-control" style="max-width:180px;" onchange="dmSetFilter('statusFilter', this.value)">
            ${['ALL', 'Active', 'Inactive', 'Lapsed', 'Archived'].map(s => `<option value="${s}" ${dmState.statusFilter === s ? 'selected' : ''}>${s === 'ALL' ? 'All Statuses' : s}</option>`).join('')}
          </select>
        </div>

        <div class="card">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Donor ID</th><th>Name & Contact</th><th>Type</th><th>Total Donated</th><th>Last Donation</th><th>Engagement</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length === 0 ? `<tr><td colspan="8" class="empty-state">No donors match the current filter.</td></tr>` : rows.map(({ d, m }) => `
                  <tr>
                    <td><strong>${esc(d.donor_code)}</strong></td>
                    <td><div style="font-weight:700;">${esc(d.full_name)}</div><small style="color:#64748b;">${esc(d.email)} · ${esc(d.phone)}</small></td>
                    <td><span class="badge badge-blue">${esc(d.donor_category || 'Individual')}</span></td>
                    <td><strong>${fmtINR(m.total)}</strong><br><small style="color:#64748b;">${m.count} donation(s)</small></td>
                    <td>${m.lastDate || '—'}</td>
                    <td><div class="dm-score-bar"><div style="width:${m.score}%;"></div></div><small>${m.score}/100</small></td>
                    <td><span class="dm-status dm-status-${m.status.toLowerCase()}">${m.status}</span></td>
                    <td style="white-space:nowrap;">
                      <button class="btn btn-secondary btn-sm" onclick="dmOpenDonorDetailModal(${d.id})">View</button>
                      <button class="btn btn-secondary btn-sm" onclick="dmOpenEditDonorModal(${d.id})">Edit</button>
                      <button class="btn btn-secondary btn-sm" onclick="dmToggleArchiveDonor(${d.id})">${d.archived ? 'Restore' : 'Archive'}</button>
                      <button class="btn btn-secondary btn-sm" style="color:#b91c1c;" onclick="dmDeleteDonor(${d.id})">Delete</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.dmSetFilter = function (key, val) {
    dmState[key] = val;
    renderCurrentView();
  };

  window.dmOpenAddDonorModal = function () {
    openDMModal('Add New Donor', `
      <form id="dm-add-donor-form" class="form-grid">
        <div class="form-group"><label class="form-label">Full Name *</label><input id="dm-d-name" class="form-control" required></div>
        <div class="form-group"><label class="form-label">Email *</label><input id="dm-d-email" type="email" class="form-control" required></div>
        <div class="form-group"><label class="form-label">Phone (10 digits) *</label><input id="dm-d-phone" class="form-control" required maxlength="15"></div>
        <div class="form-group"><label class="form-label">Donor Type</label>
          <select id="dm-d-type" class="form-control"><option>Individual</option><option>Corporate CSR</option><option>Trust/Foundation</option></select>
        </div>
        <div class="form-group"><label class="form-label">Birthday</label><input id="dm-d-dob" type="date" class="form-control"></div>
        <div class="form-group"><label class="form-label">Address</label><input id="dm-d-addr" class="form-control"></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Donor</button>
        </div>
      </form>
    `);
    document.getElementById('dm-add-donor-form').onsubmit = e => {
      e.preventDefault();
      const db = getDB();
      const nextId = db.donors.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
      const code = `DNR-${8890 + nextId}`;
      db.donors.unshift({
        id: nextId,
        donor_code: code,
        full_name: document.getElementById('dm-d-name').value.trim(),
        email: document.getElementById('dm-d-email').value.trim(),
        phone: document.getElementById('dm-d-phone').value.trim(),
        donor_category: document.getElementById('dm-d-type').value,
        dob: document.getElementById('dm-d-dob').value || '',
        address: document.getElementById('dm-d-addr').value.trim(),
        archived: false,
        created_at: todayISO()
      });
      saveDB(db);
      closeDMModal();
      notify(`Donor ${code} added successfully.`);
      renderCurrentView();
    };
  };

  window.dmOpenEditDonorModal = function (id) {
    const db = getDB();
    const d = db.donors.find(x => x.id === id);
    if (!d) return;
    openDMModal(`Edit Donor: ${d.donor_code}`, `
      <form id="dm-edit-donor-form" class="form-grid">
        <div class="form-group"><label class="form-label">Full Name *</label><input id="dm-e-name" class="form-control" value="${esc(d.full_name)}" required></div>
        <div class="form-group"><label class="form-label">Email *</label><input id="dm-e-email" type="email" class="form-control" value="${esc(d.email)}" required></div>
        <div class="form-group"><label class="form-label">Phone *</label><input id="dm-e-phone" class="form-control" value="${esc(d.phone)}" required></div>
        <div class="form-group"><label class="form-label">Donor Type</label>
          <select id="dm-e-type" class="form-control">
            ${['Individual', 'Corporate CSR', 'Trust/Foundation'].map(t => `<option ${d.donor_category === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Birthday</label><input id="dm-e-dob" type="date" class="form-control" value="${esc(d.dob || '')}"></div>
        <div class="form-group"><label class="form-label">Address</label><input id="dm-e-addr" class="form-control" value="${esc(d.address || '')}"></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Update Donor</button>
        </div>
      </form>
    `);
    document.getElementById('dm-edit-donor-form').onsubmit = e => {
      e.preventDefault();
      d.full_name = document.getElementById('dm-e-name').value.trim();
      d.email = document.getElementById('dm-e-email').value.trim();
      d.phone = document.getElementById('dm-e-phone').value.trim();
      d.donor_category = document.getElementById('dm-e-type').value;
      d.dob = document.getElementById('dm-e-dob').value;
      d.address = document.getElementById('dm-e-addr').value.trim();
      saveDB(db);
      closeDMModal();
      notify('Donor profile updated.');
      renderCurrentView();
    };
  };

  window.dmToggleArchiveDonor = function (id) {
    const db = getDB();
    const d = db.donors.find(x => x.id === id);
    if (!d) return;
    d.archived = !d.archived;
    saveDB(db);
    notify(d.archived ? 'Donor archived.' : 'Donor restored.');
    renderCurrentView();
  };

  window.dmDeleteDonor = function (id) {
    if (!confirm('Permanently delete this donor profile? Existing donation records will be retained for audit consistency.')) return;
    const db = getDB();
    db.donors = db.donors.filter(x => x.id !== id);
    saveDB(db);
    notify('Donor profile deleted.');
    renderCurrentView();
  };

  window.dmOpenDonorDetailModal = function (id) {
    const db = getDB();
    const d = db.donors.find(x => x.id === id);
    if (!d) return;
    const m = computeDonorMetrics(d, db);
    const followups = (db.donor_followups || []).filter(f => f.donor_id === id);
    openDMModal(`Donor Profile: ${d.full_name} (${d.donor_code})`, `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:14px;">
        <div class="dm-mini-stat"><span>Total Donated</span><strong>${fmtINR(m.total)}</strong></div>
        <div class="dm-mini-stat"><span>Donations</span><strong>${m.count}</strong></div>
        <div class="dm-mini-stat"><span>Engagement</span><strong>${m.score}/100</strong></div>
        <div class="dm-mini-stat"><span>Status</span><strong>${m.status}</strong></div>
      </div>
      <div style="font-size:12.5px;color:#475569;margin-bottom:12px;">
        <strong>Email:</strong> ${esc(d.email)} · <strong>Phone:</strong> ${esc(d.phone)} · <strong>Birthday:</strong> ${esc(d.dob || '—')}<br>
        <strong>Address:</strong> ${esc(d.address || '—')}
      </div>
      <h4 style="margin:10px 0 6px;">Donation History</h4>
      <div class="table-responsive" style="max-height:220px;overflow:auto;">
        <table class="data-table"><thead><tr><th>Receipt</th><th>Date</th><th>Project</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            ${m.donations.length === 0 ? '<tr><td colspan="5" class="empty-state">No donations yet.</td></tr>' : m.donations.map(x => `
              <tr><td>${esc(x.receipt_no)}</td><td>${esc(x.donation_date)}</td><td>${esc(getProjectName(db, x.project_id))}</td><td><strong>${fmtINR(x.amount)}</strong></td><td>${esc(x.payment_status)}</td></tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${followups.length ? `<h4 style="margin:12px 0 6px;">Retention Follow-ups</h4><ul style="font-size:12px;color:#475569;padding-left:18px;">${followups.map(f => `<li>${esc(f.date)}: ${esc(f.note)} (${esc(f.outcome)})</li>`).join('')}</ul>` : ''}
    `);
  };

  window.dmOpenRecordDonationModal = function () {
    const db = getDB();
    openDMModal('Record Donation', `
      <form id="dm-rec-don-form" class="form-grid">
        <div class="form-group"><label class="form-label">Donor *</label>
          <select id="dm-rd-donor" class="form-control" required>
            ${db.donors.map(d => `<option value="${d.id}">${esc(d.full_name)} (${esc(d.donor_code)})</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Project *</label>
          <select id="dm-rd-proj" class="form-control" required>
            ${db.donor_projects.filter(p => p.status !== 'Archived').map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Amount (₹) *</label><input id="dm-rd-amt" type="number" min="1" step="any" class="form-control" required></div>
        <div class="form-group"><label class="form-label">Date *</label><input id="dm-rd-date" type="date" value="${todayISO()}" class="form-control" required></div>
        <div class="form-group"><label class="form-label">Payment Method</label>
          <select id="dm-rd-method" class="form-control"><option>NEFT / Net Banking</option><option>UPI</option><option>Cheque</option><option>Bank Transfer</option></select>
        </div>
        <div class="form-group"><label class="form-label">Transaction Reference *</label><input id="dm-rd-ref" class="form-control" required placeholder="UTR / Ref #"></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;margin-top:12px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Record & Generate Receipt</button>
        </div>
      </form>
    `);
    document.getElementById('dm-rec-don-form').onsubmit = e => {
      e.preventDefault();
      recordSharedDonation({
        donor_id: Number(document.getElementById('dm-rd-donor').value),
        project_id: Number(document.getElementById('dm-rd-proj').value),
        amount: Number(document.getElementById('dm-rd-amt').value),
        donation_date: document.getElementById('dm-rd-date').value,
        payment_method: document.getElementById('dm-rd-method').value,
        payment_reference: document.getElementById('dm-rd-ref').value.trim(),
        payment_status: 'Verified'
      });
      closeDMModal();
      renderCurrentView();
    };
  };

  function recordSharedDonation(payload) {
    const db = getDB();
    const donor = db.donors.find(d => d.id === Number(payload.donor_id));
    if (!donor) return null;
    const nextId = db.donations.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
    const receiptNo = `REC-2026-${String(nextId).padStart(4, '0')}`;
    const projName = getProjectName(db, payload.project_id);

    const newDon = {
      id: nextId,
      receipt_no: receiptNo,
      donor_id: donor.id,
      donor_name: donor.full_name,
      donor_code: donor.donor_code,
      pan_number: donor.pan_number || '',
      project_id: payload.project_id,
      purpose_name: projName,
      amount: Number(payload.amount),
      donation_date: payload.donation_date || todayISO(),
      payment_method: payload.payment_method || 'Bank Transfer',
      payment_reference: payload.payment_reference || `REF-${Date.now()}`,
      payment_status: payload.payment_status || 'Verified',
      doc_status: 'Verified',
      is_demo: Boolean(payload.is_demo)
    };
    db.donations.unshift(newDon);

    // Sync to finance_records (consistent data source)
    const fNext = db.finance_records.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
    db.finance_records.unshift({
      id: fNext,
      transaction_id: `TXN-2026-${String(fNext).padStart(3, '0')}`,
      category: 'Donation Inflow',
      amount: newDon.amount,
      transaction_date: newDon.donation_date,
      payment_status: newDon.payment_status === 'Verified' ? 'Completed' : newDon.payment_status,
      reference_no: newDon.payment_reference,
      related_donor_id: donor.id,
      notes: `${payload.is_demo ? '[DEMO MODE] ' : ''}Donation from ${donor.full_name} for ${projName}`
    });

    // Auto-create sample receipt record
    const cNext = db.donor_tax_certificates.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
    db.donor_tax_certificates.unshift({
      id: cNext,
      cert_number: `SMP-80G-${new Date().getFullYear()}-${String(cNext).padStart(4, '0')}`,
      donor_id: donor.id,
      donation_id: newDon.id,
      eligible_amount: newDon.amount,
      issue_date: newDon.donation_date,
      is_sample: true,
      status: 'Sample Generated'
    });

    // Update matching pending donation cycle if any
    const monthKey = newDon.donation_date.slice(0, 7);
    const cyc = db.donor_cycles.find(c => c.donor_id === donor.id && c.month === monthKey && c.status !== 'Completed');
    if (cyc && newDon.payment_status === 'Verified') {
      cyc.status = 'Completed';
      cyc.donation_id = newDon.id;
    }

    // Auto-create anniversary tracking record for successful donations only
    if (newDon.payment_status === 'Verified' || newDon.payment_status === 'Approved') {
      syncAnniversaryRecords(db);
    }

    saveDB(db);
    notify(`Recorded ${fmtINR(newDon.amount)} (${receiptNo}) & updated analytics/reconciliation.`);
    return newDon;
  }

  // ---------- 2. AUTO PAYMENT REMINDERS (EMAIL & SMS) ----------
  function renderRemindersView(mount, db) {
    const t = db.donor_templates;
    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          'Auto Payment Reminders',
          'Schedule monthly reminders via Email or SMS. Preview/simulation mode is active until a server-side provider is configured.',
          `<button class="btn btn-primary" onclick="dmOpenScheduleReminderModal()">+ Schedule Reminder</button>`
        )}

        <div class="dm-notice">
          <span class="material-icons-round">info</span>
          <div><strong>Simulated Delivery Mode:</strong> Email & SMS reminders are logged locally with simulated delivery status. No external messages are sent without configured server-side provider credentials.</div>
        </div>

        <div class="card" style="margin-bottom:20px;">
          <div class="card-header"><h3 class="card-title">Reminder History & Queue (${db.donor_reminders.length})</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Donor</th><th>Channel</th><th>Project</th><th>Amount</th><th>Due Date</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${db.donor_reminders.length === 0 ? `<tr><td colspan="7" class="empty-state">No reminders scheduled yet.</td></tr>` : db.donor_reminders.map(r => `
                  <tr>
                    <td><strong>${esc(r.donor_name)}</strong></td>
                    <td><span class="badge badge-blue">${esc(r.channel)}</span></td>
                    <td>${esc(getProjectName(db, r.project_id))}</td>
                    <td>${fmtINR(r.amount)}</td>
                    <td>${esc(r.due_date)}</td>
                    <td><span class="dm-status dm-status-${r.status === 'Simulated Sent' ? 'active' : (r.status === 'Failed' ? 'lapsed' : 'inactive')}">${esc(r.status)}</span></td>
                    <td>
                      ${r.status !== 'Simulated Sent' ? `<button class="btn btn-secondary btn-sm" onclick="dmSendReminder(${r.id})">Send (Sim)</button>` : '<small style="color:#64748b;">Sent</small>'}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">Email & SMS Reminder Templates</h3></div>
          <div class="card-body form-grid">
            <div class="form-group full-width"><label class="form-label">Email Template</label><textarea id="dm-tpl-pe" class="form-control" rows="2">${esc(t.payment_email)}</textarea></div>
            <div class="form-group full-width"><label class="form-label">SMS Template</label><textarea id="dm-tpl-ps" class="form-control" rows="2">${esc(t.payment_sms)}</textarea></div>
            <div class="form-group full-width"><button class="btn btn-primary" onclick="dmSaveTemplates()">Save Templates</button></div>
          </div>
        </div>
      </div>
    `;
  }

  window.dmOpenScheduleReminderModal = function () {
    const db = getDB();
    openDMModal('Schedule Payment Reminder', `
      <form id="dm-rem-form" class="form-grid">
        <div class="form-group"><label class="form-label">Donor *</label><select id="dm-rm-donor" class="form-control">${db.donors.map(d => `<option value="${d.id}">${esc(d.full_name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Project</label><select id="dm-rm-proj" class="form-control">${db.donor_projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Channel *</label><select id="dm-rm-chan" class="form-control"><option value="Email">Email</option><option value="SMS">SMS</option><option value="Email + SMS">Email + SMS</option></select></div>
        <div class="form-group"><label class="form-label">Amount (₹) *</label><input id="dm-rm-amt" type="number" min="1" class="form-control" required></div>
        <div class="form-group"><label class="form-label">Due Date *</label><input id="dm-rm-date" type="date" value="${todayISO()}" class="form-control" required></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Schedule</button>
        </div>
      </form>
    `);
    document.getElementById('dm-rem-form').onsubmit = e => {
      e.preventDefault();
      const db2 = getDB();
      const donorId = Number(document.getElementById('dm-rm-donor').value);
      const dueDate = document.getElementById('dm-rm-date').value;
      const channel = document.getElementById('dm-rm-chan').value;
      // Duplicate prevention
      if (db2.donor_reminders.some(x => x.donor_id === donorId && x.due_date === dueDate && x.channel === channel)) {
        notify('Duplicate reminder prevented for this donor, date & channel.', 'error');
        return;
      }
      const donor = db2.donors.find(x => x.id === donorId);
      db2.donor_reminders.unshift({
        id: Date.now(),
        donor_id: donorId,
        donor_name: donor ? donor.full_name : 'Donor',
        project_id: Number(document.getElementById('dm-rm-proj').value),
        channel,
        amount: Number(document.getElementById('dm-rm-amt').value),
        due_date: dueDate,
        status: dueDate < todayISO() ? 'Overdue' : 'Scheduled'
      });
      saveDB(db2);
      closeDMModal();
      notify('Reminder scheduled.');
      renderCurrentView();
    };
  };

  window.dmSendReminder = function (id) {
    const db = getDB();
    const r = db.donor_reminders.find(x => x.id === id);
    if (!r) return;
    r.status = 'Simulated Sent';
    db.donor_communications.unshift({
      id: Date.now(),
      donor_name: r.donor_name,
      channel: r.channel,
      type: 'Payment Reminder',
      date: todayISO(),
      status: 'Simulated Delivered',
      preview: `Reminder for ${fmtINR(r.amount)} due ${r.due_date}.`
    });
    saveDB(db);
    notify(`Reminder simulated via ${r.channel}.`);
    renderCurrentView();
  };

  window.dmSaveTemplates = function () {
    const db = getDB();
    db.donor_templates.payment_email = document.getElementById('dm-tpl-pe').value;
    db.donor_templates.payment_sms = document.getElementById('dm-tpl-ps').value;
    saveDB(db);
    notify('Templates saved.');
  };

  // ---------- 3. 80G RECEIPT AUTOMATION ----------
  function renderReceiptsView(mount, db) {
    const cfg = db.donor_config;
    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          '80G Receipt Automation',
          'Configurable NGO details and downloadable/printable receipts. Sample receipts are clearly marked and not legally valid tax certificates.',
          `<button class="btn btn-secondary" onclick="dmOpenConfigModal()">Configure NGO Details</button>`
        )}

        <div class="dm-notice">
          <span class="material-icons-round">gpp_maybe</span>
          <div><strong>Sample Mode Active:</strong> Configure your official NGO name, PAN, and 80G registration number before issuing legally valid receipts. Unconfigured receipts display a clear <em>SAMPLE RECEIPT</em> watermark.</div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">Receipt History (${db.donations.length})</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Receipt No</th><th>Donor</th><th>Amount</th><th>Date</th><th>Reference</th><th>Type</th><th>Action</th></tr></thead>
              <tbody>
                ${db.donations.map(don => `
                  <tr>
                    <td><strong>${esc(don.receipt_no)}</strong></td>
                    <td>${esc(don.donor_name || 'Donor')}</td>
                    <td><strong>${fmtINR(don.amount)}</strong></td>
                    <td>${esc(don.donation_date)}</td>
                    <td><code>${esc(don.payment_reference || 'N/A')}</code></td>
                    <td><span class="badge badge-yellow">${cfg.ngo_80g_reg ? 'Configured' : 'SAMPLE RECEIPT'}</span></td>
                    <td><button class="btn btn-primary btn-sm" onclick="dmPrintReceipt(${don.id})">Print / PDF</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.dmOpenConfigModal = function () {
    const cfg = getDB().donor_config;
    openDMModal('Configure NGO Receipt Details', `
      <form id="dm-cfg-form" class="form-grid">
        <div class="form-group full-width"><label class="form-label">NGO Legal Name</label><input id="dm-c-name" class="form-control" value="${esc(cfg.ngo_name)}"></div>
        <div class="form-group full-width"><label class="form-label">Registered Address</label><input id="dm-c-addr" class="form-control" value="${esc(cfg.ngo_address)}"></div>
        <div class="form-group"><label class="form-label">NGO PAN (Optional)</label><input id="dm-c-pan" class="form-control" value="${esc(cfg.ngo_pan)}"></div>
        <div class="form-group"><label class="form-label">80G Reg Number (Optional)</label><input id="dm-c-reg" class="form-control" value="${esc(cfg.ngo_80g_reg)}"></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Settings</button>
        </div>
      </form>
    `);
    document.getElementById('dm-cfg-form').onsubmit = e => {
      e.preventDefault();
      const db = getDB();
      db.donor_config.ngo_name = document.getElementById('dm-c-name').value.trim();
      db.donor_config.ngo_address = document.getElementById('dm-c-addr').value.trim();
      db.donor_config.ngo_pan = document.getElementById('dm-c-pan').value.trim();
      db.donor_config.ngo_80g_reg = document.getElementById('dm-c-reg').value.trim();
      db.donor_config.is_sample_mode = !db.donor_config.ngo_80g_reg;
      saveDB(db);
      closeDMModal();
      notify('NGO details saved.');
      renderCurrentView();
    };
  };

  window.dmPrintReceipt = function (donationId) {
    const db = getDB();
    const don = db.donations.find(x => x.id === donationId);
    if (!don) return;
    const cfg = db.donor_config;
    const isSample = !cfg.ngo_80g_reg;
    const w = window.open('', '_blank', 'width=800,height=650');
    if (!w) { notify('Please allow popups to print PDF receipt.', 'error'); return; }
    w.document.write(`<!DOCTYPE html><html><head><title>${esc(don.receipt_no)}</title>
      <style>body{font-family:Arial,sans-serif;padding:36px;color:#0f172a}.box{border:2px solid #ea580c;border-radius:12px;padding:28px;position:relative}.wm{color:#dc2626;border:1px solid #dc2626;display:inline-block;padding:4px 10px;border-radius:6px;font-weight:bold;font-size:12px;margin-bottom:12px}.row{display:flex;justify-content:space-between;margin:8px 0;font-size:14px}.amt{font-size:28px;font-weight:900;color:#ea580c;margin:16px 0}</style>
      </head><body><div class="box">
      ${isSample ? '<div class="wm">SAMPLE RECEIPT – NOT A LEGALLY VALID TAX CERTIFICATE</div>' : ''}
      <h2 style="margin:0;">${esc(cfg.ngo_name)}</h2>
      <p style="font-size:12px;color:#475569;">${esc(cfg.ngo_address)}${cfg.ngo_pan ? ` | PAN: ${esc(cfg.ngo_pan)}` : ''}${cfg.ngo_80g_reg ? ` | 80G: ${esc(cfg.ngo_80g_reg)}` : ''}</p>
      <hr>
      <div class="row"><span><strong>Receipt No:</strong> ${esc(don.receipt_no)}</span><span><strong>Date:</strong> ${esc(don.donation_date)}</span></div>
      <div class="row"><span><strong>Donor:</strong> ${esc(don.donor_name)} (${esc(don.donor_code || '')})</span><span><strong>Reference:</strong> ${esc(don.payment_reference || 'N/A')}</span></div>
      <div class="row"><span><strong>Project:</strong> ${esc(getProjectName(db, don.project_id))}</span><span><strong>Method:</strong> ${esc(don.payment_method || 'Bank Transfer')}</span></div>
      <div class="amt">${fmtINR(don.amount)}</div>
      <p style="font-size:12px;color:#64748b;">Generated from MindSkills ERP local data.</p>
      <button onclick="window.print()" style="margin-top:16px;padding:8px 16px;">Print / Save as PDF</button>
      </div></body></html>`);
    w.document.close();
  };

  // ---------- 4. REPORTS & ANALYTICS ----------
  function renderAnalyticsView(mount, db) {
    const filtered = db.donations.filter(d => {
      if (dmState.projectFilter !== 'ALL' && String(d.project_id) !== dmState.projectFilter) return false;
      if (dmState.dateFrom && d.donation_date < dmState.dateFrom) return false;
      if (dmState.dateTo && d.donation_date > dmState.dateTo) return false;
      return true;
    });
    const total = filtered.reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const activeCount = db.donors.filter(d => computeDonorMetrics(d, db).status === 'Active').length;
    const retentionRate = db.donors.length ? Math.round((activeCount / db.donors.length) * 100) : 0;

    // Project breakdown
    const projTotals = db.donor_projects.map(p => ({
      name: p.name,
      amount: filtered.filter(d => Number(d.project_id) === p.id).reduce((s, x) => s + (Number(x.amount) || 0), 0)
    }));
    const maxProj = Math.max(1, ...projTotals.map(x => x.amount));

    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader('Reports & Analytics', 'All metrics and charts are calculated dynamically from the shared local database.', `<button class="btn btn-secondary" onclick="dmExportAnalytics()">Export Report CSV</button>`)}
        <div class="dm-toolbar">
          <select class="form-control" style="max-width:220px;" onchange="dmSetFilter('projectFilter', this.value)">
            <option value="ALL">All Projects</option>
            ${db.donor_projects.map(p => `<option value="${p.id}" ${String(dmState.projectFilter) === String(p.id) ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
          <input type="date" class="form-control" style="max-width:170px;" value="${esc(dmState.dateFrom)}" onchange="dmSetFilter('dateFrom', this.value)">
          <input type="date" class="form-control" style="max-width:170px;" value="${esc(dmState.dateTo)}" onchange="dmSetFilter('dateTo', this.value)">
        </div>
        <div class="dm-kpi-row">
          <div class="dm-kpi-card"><div class="dm-kpi-label">Total Donors</div><div class="dm-kpi-value">${db.donors.length}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Filtered Donations</div><div class="dm-kpi-value">${filtered.length}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Collected Amount</div><div class="dm-kpi-value">${fmtINR(total)}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Retention Rate</div><div class="dm-kpi-value">${retentionRate}%</div></div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Project-wise Collections</h3></div>
          <div class="card-body">
            ${projTotals.map(p => `
              <div style="margin-bottom:14px;">
                <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:4px;"><span>${esc(p.name)}</span><span>${fmtINR(p.amount)}</span></div>
                <div style="background:#f1f5f9;border-radius:8px;height:14px;overflow:hidden;"><div style="background:#ea580c;height:100%;width:${Math.round((p.amount / maxProj) * 100)}%;"></div></div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  window.dmExportAnalytics = function () {
    const db = getDB();
    downloadCSV('donor_analytics_report.csv', db.donations.map(d => ({
      Receipt: d.receipt_no, Donor: d.donor_name, Project: getProjectName(db, d.project_id), Amount: d.amount, Date: d.donation_date, Status: d.payment_status
    })));
  };

  // ---------- 5. DONATION REMINDER HUB (REPLACES DONOR RETENTION TOOLS) ----------
  const hubState = {
    tab: 'upcoming',
    rangeFilter: 'ALL',
    customFrom: '',
    customTo: '',
    historySearch: '',
    historyStatus: 'ALL'
  };

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  }

  function parseYMD(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || ''));
    if (!m) return null;
    return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  }

  function toYMD(y, m, d) {
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  function diffDaysYMD(fromYMD, toYMD) {
    const a = parseYMD(fromYMD);
    const b = parseYMD(toYMD);
    if (!a || !b) return 0;
    const t1 = Date.UTC(a.y, a.m - 1, a.d);
    const t2 = Date.UTC(b.y, b.m - 1, b.d);
    return Math.round((t2 - t1) / 86400000);
  }

  function getNextAnniversaryDate(origDateStr, refDateStr) {
    const orig = parseYMD(origDateStr);
    const ref = parseYMD(refDateStr || todayISO());
    if (!orig || !ref) return origDateStr || todayISO();
    const calcForYear = year => {
      const day = (orig.m === 2 && orig.d === 29 && !isLeapYear(year)) ? 28 : orig.d;
      return toYMD(year, orig.m, day);
    };
    let year = Math.max(orig.y + 1, ref.y);
    let candidate = calcForYear(year);
    if (candidate < toYMD(ref.y, ref.m, ref.d)) {
      year += 1;
      candidate = calcForYear(year);
    }
    return candidate;
  }

  function ensureReminderHubCollections(db) {
    let changed = false;
    if (!Array.isArray(db.donor_anniversaries)) {
      db.donor_anniversaries = [];
      changed = true;
    }
    if (!Array.isArray(db.donor_anniversary_history)) {
      db.donor_anniversary_history = [];
      changed = true;
    }
    if (!db.donor_anniversary_settings) {
      db.donor_anniversary_settings = {
        enabled: true,
        email_enabled: true,
        sms_enabled: true,
        leap_policy: 'feb28',
        email_subject: 'Thank You for Your Continued Support!',
        email_body: `Dear [Donor Name],\n\nToday marks another year since your generous donation of [Donation Amount] to [Project Name] on [Original Donation Date].\n\nYour kindness and support mean a lot to us.\n\nThank you for being part of our journey and helping us make a difference.\n\nWith gratitude,\n\n[NGO Name]`,
        sms_body: `Dear [Donor Name], thank you for your generous donation of [Donation Amount] to [NGO Name] on [Original Donation Date]. We truly appreciate your continued support!`
      };
      changed = true;
    }
    if (changed) saveDB(db);
  }

  function syncAnniversaryRecords(db) {
    ensureReminderHubCollections(db);
    const today = todayISO();
    let changed = false;
    const validDonations = db.donations.filter(d =>
      (d.payment_status === 'Verified' || d.payment_status === 'Approved') && d.donation_date
    );
    validDonations.forEach(don => {
      const donor = db.donors.find(x => x.id === don.donor_id || (don.donor_code && x.donor_code === don.donor_code)) || {};
      const existing = db.donor_anniversaries.find(a => a.donation_id === don.id);
      const nextAnn = getNextAnniversaryDate(don.donation_date, today);
      if (!existing) {
        db.donor_anniversaries.push({
          id: Date.now() + Math.floor(Math.random() * 100000),
          donor_id: don.donor_id,
          donor_name: donor.full_name || don.donor_name || 'Donor',
          donor_email: donor.email || '',
          donor_phone: donor.phone || '',
          donation_id: don.id,
          receipt_no: don.receipt_no || `DON-${don.id}`,
          original_date: don.donation_date,
          amount: Number(don.amount) || 0,
          project_name: don.purpose_name || getProjectName(db, don.project_id),
          anniversary_date: nextAnn,
          next_reminder_date: nextAnn,
          last_reminder_date: null,
          status: 'Upcoming'
        });
        changed = true;
      } else if (existing.anniversary_date < today) {
        existing.anniversary_date = nextAnn;
        existing.next_reminder_date = nextAnn;
        existing.status = 'Upcoming';
        changed = true;
      }
    });
    if (changed) saveDB(db);
  }

  function fillAnniversaryTemplate(tpl, rec, db) {
    const ngo = (db.donor_config && db.donor_config.ngo_name) || 'MINDS TRUST';
    return String(tpl || '')
      .replaceAll('[Donor Name]', rec.donor_name || 'Donor')
      .replaceAll('[Donation Amount]', fmtINR(rec.amount))
      .replaceAll('[Project Name]', rec.project_name || 'General Fund')
      .replaceAll('[Original Donation Date]', rec.original_date || '')
      .replaceAll('[NGO Name]', ngo);
  }

  function renderRetentionView(mount, db) {
    ensureReminderHubCollections(db);
    syncAnniversaryRecords(db);
    const today = todayISO();
    const curMonth = today.slice(0, 7);
    const settings = db.donor_anniversary_settings;
    const records = db.donor_anniversaries.map(r => ({
      ...r,
      daysRemaining: diffDaysYMD(today, r.anniversary_date)
    })).sort((a, b) => a.anniversary_date.localeCompare(b.anniversary_date));

    const hist = db.donor_anniversary_history;
    const todayCount = records.filter(r => r.daysRemaining === 0).length;
    const upcomingCount = records.filter(r => r.daysRemaining >= 0 && r.daysRemaining <= 30).length;
    const thisMonthCount = records.filter(r => String(r.anniversary_date).slice(0, 7) === curMonth).length;
    const sentCount = hist.filter(h => h.status === 'Sent' || h.status === 'Delivered').length;
    const pendingCount = records.filter(r => r.status === 'Upcoming' || r.status === 'Pending').length;
    const failedCount = hist.filter(h => h.status === 'Failed').length;

    const filteredRecords = records.filter(r => {
      if (hubState.rangeFilter === 'TODAY') return r.daysRemaining === 0;
      if (hubState.rangeFilter === 'TOMORROW') return r.daysRemaining === 1;
      if (hubState.rangeFilter === '7D') return r.daysRemaining >= 0 && r.daysRemaining <= 7;
      if (hubState.rangeFilter === '30D') return r.daysRemaining >= 0 && r.daysRemaining <= 30;
      if (hubState.rangeFilter === 'MONTH') return String(r.anniversary_date).slice(0, 7) === curMonth;
      if (hubState.rangeFilter === 'CUSTOM') {
        if (hubState.customFrom && r.anniversary_date < hubState.customFrom) return false;
        if (hubState.customTo && r.anniversary_date > hubState.customTo) return false;
      }
      return true;
    });

    const filteredHist = hist.filter(h => {
      if (hubState.historyStatus !== 'ALL' && h.status !== hubState.historyStatus) return false;
      if (hubState.historySearch) {
        const q = hubState.historySearch.toLowerCase();
        return [h.donor_name, h.receipt_no, h.channel, h.message].some(v => String(v || '').toLowerCase().includes(q));
      }
      return true;
    });

    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          'Donation Reminder Hub',
          'Automatically tracks each successful donation anniversary and prepares yearly appreciation reminders via Email & SMS.',
          `<button class="btn btn-primary" onclick="dmHubProcessDue()">Run Due Reminders Check</button>`
        )}

        <div class="dm-notice">
          <span class="material-icons-round">info</span>
          <div><strong>Local Browser Mode:</strong> Due-reminder checks run when the app is opened or triggered manually. True background sending while the browser is closed requires a server-side scheduler (cron/worker) with live Email/SMS provider credentials.</div>
        </div>

        <div class="dm-kpi-row">
          <div class="dm-kpi-card"><div class="dm-kpi-label">Anniversary Records</div><div class="dm-kpi-value">${records.length}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Today's Reminders</div><div class="dm-kpi-value" style="color:#ea580c;">${todayCount}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Upcoming (30d)</div><div class="dm-kpi-value">${upcomingCount}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">This Month</div><div class="dm-kpi-value">${thisMonthCount}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Reminders Sent</div><div class="dm-kpi-value" style="color:#16a34a;">${sentCount}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Pending</div><div class="dm-kpi-value" style="color:#d97706;">${pendingCount}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Failed</div><div class="dm-kpi-value" style="color:#dc2626;">${failedCount}</div></div>
        </div>

        <div class="dm-toolbar" style="margin-bottom:16px;">
          <button class="btn ${hubState.tab === 'upcoming' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="dmHubTab('upcoming')">Upcoming Anniversaries</button>
          <button class="btn ${hubState.tab === 'templates' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="dmHubTab('templates')">Templates & Settings</button>
          <button class="btn ${hubState.tab === 'history' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="dmHubTab('history')">Reminder History (${hist.length})</button>
        </div>

        ${hubState.tab === 'upcoming' ? `
          <div class="dm-toolbar">
            <select class="form-control" style="max-width:200px;" onchange="dmHubSetRange(this.value)">
              ${[['ALL', 'All Anniversaries'], ['TODAY', 'Today'], ['TOMORROW', 'Tomorrow'], ['7D', 'Next 7 Days'], ['30D', 'Next 30 Days'], ['MONTH', 'This Month'], ['CUSTOM', 'Custom Date Range']].map(([v, l]) => `<option value="${v}" ${hubState.rangeFilter === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
            ${hubState.rangeFilter === 'CUSTOM' ? `
              <input type="date" class="form-control" style="max-width:165px;" value="${esc(hubState.customFrom)}" onchange="dmHubSetCustomDate('customFrom', this.value)">
              <input type="date" class="form-control" style="max-width:165px;" value="${esc(hubState.customTo)}" onchange="dmHubSetCustomDate('customTo', this.value)">
            ` : ''}
          </div>
          <div class="card">
            <div class="table-responsive">
              <table class="data-table">
                <thead><tr><th>Donor</th><th>Original Date</th><th>Amount</th><th>Project</th><th>Anniversary Date</th><th>Days Left</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${filteredRecords.length === 0 ? '<tr><td colspan="8" class="empty-state">No donation anniversaries match this filter.</td></tr>' : filteredRecords.map(r => `
                    <tr>
                      <td><strong>${esc(r.donor_name)}</strong><br><small style="color:#64748b;">${esc(r.donor_email || '—')} · ${esc(r.donor_phone || '—')}</small></td>
                      <td>${esc(r.original_date)}<br><small style="color:#64748b;">${esc(r.receipt_no)}</small></td>
                      <td><strong>${fmtINR(r.amount)}</strong></td>
                      <td>${esc(r.project_name)}</td>
                      <td><strong>${esc(r.anniversary_date)}</strong></td>
                      <td>${r.daysRemaining === 0 ? '<span class="badge badge-green">Today</span>' : `${r.daysRemaining} days`}</td>
                      <td><span class="dm-status dm-status-${r.status === 'Sent' ? 'active' : 'inactive'}">${esc(r.status)}</span></td>
                      <td><button class="btn btn-primary btn-sm" onclick="dmHubPreviewAndSend(${r.id})">Preview / Send</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}

        ${hubState.tab === 'templates' ? `
          <div class="card" style="padding:20px;">
            <h3 class="card-title" style="margin-bottom:12px;">Channel Settings & Message Templates</h3>
            <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:14px;font-size:13px;">
              <label><input type="checkbox" id="dm-hub-en" ${settings.enabled ? 'checked' : ''}> Enable Anniversary Reminders</label>
              <label><input type="checkbox" id="dm-hub-em" ${settings.email_enabled ? 'checked' : ''}> Enable Email Channel</label>
              <label><input type="checkbox" id="dm-hub-sm" ${settings.sms_enabled ? 'checked' : ''}> Enable SMS Channel</label>
            </div>
            <div class="form-grid">
              <div class="form-group full-width"><label class="form-label">Email Subject</label><input id="dm-hub-esub" class="form-control" value="${esc(settings.email_subject)}"></div>
              <div class="form-group full-width"><label class="form-label">Email Body Template</label><textarea id="dm-hub-ebody" class="form-control" rows="6">${esc(settings.email_body)}</textarea></div>
              <div class="form-group full-width"><label class="form-label">SMS Template</label><textarea id="dm-hub-sbody" class="form-control" rows="3">${esc(settings.sms_body)}</textarea></div>
              <div class="form-group full-width"><small style="color:#64748b;">Placeholders: <code>[Donor Name]</code>, <code>[Donation Amount]</code>, <code>[Project Name]</code>, <code>[Original Donation Date]</code>, <code>[NGO Name]</code></small></div>
              <div class="form-group full-width"><button class="btn btn-primary" onclick="dmHubSaveSettings()">Save Settings & Templates</button></div>
            </div>
          </div>
        ` : ''}

        ${hubState.tab === 'history' ? `
          <div class="dm-toolbar">
            <input class="form-control dm-search" placeholder="Search history..." value="${esc(hubState.historySearch)}" oninput="dmHubHistFilter('historySearch', this.value)">
            <select class="form-control" style="max-width:170px;" onchange="dmHubHistFilter('historyStatus', this.value)">
              ${['ALL', 'Upcoming', 'Pending', 'Sent', 'Delivered', 'Failed', 'Skipped'].map(s => `<option value="${s}" ${hubState.historyStatus === s ? 'selected' : ''}>${s === 'ALL' ? 'All Statuses' : s}</option>`).join('')}
            </select>
          </div>
          <div class="card">
            <div class="table-responsive">
              <table class="data-table">
                <thead><tr><th>Donor</th><th>Donation</th><th>Anniversary</th><th>Channel</th><th>Sent Date</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${filteredHist.length === 0 ? '<tr><td colspan="7" class="empty-state">No reminder history recorded yet.</td></tr>' : filteredHist.map(h => `
                    <tr>
                      <td><strong>${esc(h.donor_name)}</strong></td>
                      <td>${esc(h.receipt_no)}<br><small style="color:#64748b;">Orig: ${esc(h.original_date)}</small></td>
                      <td>${esc(h.anniversary_date)}</td>
                      <td><span class="badge badge-blue">${esc(h.channel)}</span></td>
                      <td>${esc(h.sent_date)}</td>
                      <td><span class="dm-status dm-status-${h.status === 'Failed' ? 'lapsed' : (h.status === 'Sent' || h.status === 'Delivered' ? 'active' : 'inactive')}">${esc(h.status)}</span>${h.simulated ? ' <small style="color:#64748b;">(Sim)</small>' : ''}</td>
                      <td>${h.status === 'Failed' ? `<button class="btn btn-secondary btn-sm" onclick="dmHubRetry(${h.id})">Retry</button>` : '—'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  window.dmHubTab = tab => { hubState.tab = tab; renderCurrentView(); };
  window.dmHubSetRange = r => { hubState.rangeFilter = r; renderCurrentView(); };
  window.dmHubSetCustomDate = (k, v) => { hubState[k] = v; renderCurrentView(); };
  window.dmHubHistFilter = (k, v) => { hubState[k] = v; renderCurrentView(); };

  window.dmHubSaveSettings = () => {
    const db = getDB();
    ensureReminderHubCollections(db);
    db.donor_anniversary_settings.enabled = document.getElementById('dm-hub-en').checked;
    db.donor_anniversary_settings.email_enabled = document.getElementById('dm-hub-em').checked;
    db.donor_anniversary_settings.sms_enabled = document.getElementById('dm-hub-sm').checked;
    db.donor_anniversary_settings.email_subject = document.getElementById('dm-hub-esub').value.trim();
    db.donor_anniversary_settings.email_body = document.getElementById('dm-hub-ebody').value;
    db.donor_anniversary_settings.sms_body = document.getElementById('dm-hub-sbody').value;
    saveDB(db);
    notify('Reminder Hub settings & templates saved.');
  };

  window.dmHubPreviewAndSend = id => {
    const db = getDB();
    ensureReminderHubCollections(db);
    const rec = db.donor_anniversaries.find(a => a.id === id);
    if (!rec) return;
    const s = db.donor_anniversary_settings;
    const emailPreview = fillAnniversaryTemplate(s.email_body, rec, db);
    const smsPreview = fillAnniversaryTemplate(s.sms_body, rec, db);
    openDMModal(`Anniversary Reminder: ${rec.donor_name}`, `
      <div style="font-size:12.5px;color:#475569;margin-bottom:10px;"><strong>Donation:</strong> ${esc(rec.receipt_no)} (${fmtINR(rec.amount)}) · <strong>Anniversary:</strong> ${esc(rec.anniversary_date)}</div>
      <div class="form-group" style="margin-bottom:10px;"><label class="form-label">Select Channel</label>
        <select id="dm-hub-chan" class="form-control"><option value="Email">Email</option><option value="SMS">SMS</option><option value="Both">Email & SMS</option></select>
      </div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:10px;font-size:12px;">
        <strong>Email Preview (${esc(s.email_subject)}):</strong><pre style="white-space:pre-wrap;font-family:inherit;margin:6px 0 0;">${esc(emailPreview)}</pre>
      </div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:12px;font-size:12px;">
        <strong>SMS Preview:</strong><div style="margin-top:4px;">${esc(smsPreview)}</div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="dmHubSend(${rec.id}, document.getElementById('dm-hub-chan').value)">Send Reminder (Simulated)</button>
      </div>
    `);
  };

  window.dmHubSend = (id, channelSelection) => {
    const db = getDB();
    ensureReminderHubCollections(db);
    const rec = db.donor_anniversaries.find(a => a.id === id);
    if (!rec) return;
    const channels = channelSelection === 'Both' ? ['Email', 'SMS'] : [channelSelection];
    const annYear = String(rec.anniversary_date).slice(0, 4);
    const s = db.donor_anniversary_settings;
    let sentAny = false;
    channels.forEach(ch => {
      // Duplicate prevention per donation + anniversary year + channel
      const dup = db.donor_anniversary_history.some(h =>
        h.donation_id === rec.donation_id && String(h.anniversary_date).slice(0, 4) === annYear && h.channel === ch && (h.status === 'Sent' || h.status === 'Delivered')
      );
      if (dup) {
        notify(`Duplicate ${ch} reminder prevented for ${rec.receipt_no} (${annYear}).`, 'error');
        return;
      }
      const msg = fillAnniversaryTemplate(ch === 'Email' ? s.email_body : s.sms_body, rec, db);
      db.donor_anniversary_history.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        donor_id: rec.donor_id,
        donor_name: rec.donor_name,
        donation_id: rec.donation_id,
        receipt_no: rec.receipt_no,
        original_date: rec.original_date,
        anniversary_date: rec.anniversary_date,
        channel: ch,
        message: msg,
        sent_date: todayISO(),
        status: 'Sent',
        simulated: true
      });
      sentAny = true;
    });
    if (sentAny) {
      rec.last_reminder_date = todayISO();
      rec.status = 'Sent';
      saveDB(db);
      closeDMModal();
      notify('Anniversary reminder logged (Simulated delivery).');
      renderCurrentView();
    }
  };

  window.dmHubRetry = histId => {
    const db = getDB();
    const h = db.donor_anniversary_history.find(x => x.id === histId);
    if (!h) return;
    h.status = 'Sent';
    h.sent_date = todayISO();
    h.simulated = true;
    saveDB(db);
    notify('Reminder retry completed (Simulated).');
    renderCurrentView();
  };

  window.dmHubProcessDue = () => {
    const db = getDB();
    ensureReminderHubCollections(db);
    syncAnniversaryRecords(db);
    if (!db.donor_anniversary_settings.enabled) {
      notify('Anniversary reminders are currently disabled in Settings.', 'error');
      return;
    }
    const today = todayISO();
    const due = db.donor_anniversaries.filter(a => a.anniversary_date === today);
    let processed = 0;
    due.forEach(rec => {
      const ch = db.donor_anniversary_settings.email_enabled && db.donor_anniversary_settings.sms_enabled ? 'Both' : (db.donor_anniversary_settings.email_enabled ? 'Email' : 'SMS');
      if (ch) { window.dmHubSend(rec.id, ch); processed++; }
    });
    notify(processed ? `Processed ${processed} due anniversary reminder(s) for today.` : 'No due anniversary reminders for today.');
  };

  // ---------- 6. BIRTHDAY AUTOMATION ----------
  function renderBirthdaysView(mount, db) {
    const todayMD = todayISO().slice(5);
    const list = db.donors.filter(d => d.dob).map(d => ({ d, md: String(d.dob).slice(5), isToday: String(d.dob).slice(5) === todayMD }));
    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader('Birthday Automation', 'Track today\'s and upcoming donor birthdays, send simulated Email/SMS greetings, and track gifts.')}
        <div class="dm-notice"><span class="material-icons-round">info</span><div>Automatic background sending requires a server while the browser is closed. In local browser mode, greetings are simulated and logged here.</div></div>
        <div class="card">
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Donor</th><th>Birthday</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${list.length === 0 ? '<tr><td colspan="4" class="empty-state">No donor birthdays recorded yet.</td></tr>' : list.map(({ d, isToday }) => `
                  <tr>
                    <td><strong>${esc(d.full_name)}</strong><br><small>${esc(d.email)} · ${esc(d.phone)}</small></td>
                    <td>${esc(d.dob)}</td>
                    <td>${isToday ? '<span class="badge badge-green">Today!</span>' : '<span class="badge badge-blue">Upcoming</span>'}</td>
                    <td>
                      <button class="btn btn-primary btn-sm" onclick="dmSendBirthday(${d.id}, 'Email')">Email Greeting (Sim)</button>
                      <button class="btn btn-secondary btn-sm" onclick="dmSendBirthday(${d.id}, 'SMS')">SMS Greeting (Sim)</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.dmSendBirthday = function (donorId, channel) {
    const db = getDB();
    const d = db.donors.find(x => x.id === donorId);
    if (!d) return;
    db.donor_birthday_gifts.unshift({ id: Date.now(), donor_id: donorId, donor_name: d.full_name, channel, date: todayISO(), status: 'Simulated Sent' });
    db.donor_communications.unshift({ id: Date.now(), donor_name: d.full_name, channel, type: 'Birthday Greeting', date: todayISO(), status: 'Simulated Delivered', preview: `Happy Birthday ${d.full_name}!` });
    saveDB(db);
    notify(`Birthday greeting simulated via ${channel} for ${d.full_name}.`);
  };

  // ---------- 7. PAYMENT GATEWAY INTEGRATION (RAZORPAY DEMO MODE) ----------
  function renderGatewayView(mount, db) {
    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          'Payment Gateway Integration (DEMO MODE)',
          'Simulated Razorpay-style payment workflow. No real money is collected and no live credentials are used.',
          `<button class="btn btn-primary" onclick="dmCreateDemoPayment()">+ Create Demo Payment Request</button>`
        )}
        <div class="dm-notice" style="background:#fff7ed;border-color:#fdba74;color:#9a3412;">
          <span class="material-icons-round">warning</span>
          <div><strong>RAZORPAY DEMO MODE ONLY:</strong> All payment links and transactions below are 100% simulated for ERP testing. Never collect real money here.</div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Demo Payment Requests (${db.donor_demo_payments.length})</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Demo Txn ID</th><th>Donor</th><th>Project</th><th>Amount</th><th>Status</th><th>Simulate Outcome</th></tr></thead>
              <tbody>
                ${db.donor_demo_payments.length === 0 ? '<tr><td colspan="6" class="empty-state">No demo payment requests yet. Click "+ Create Demo Payment Request".</td></tr>' : db.donor_demo_payments.map(p => `
                  <tr>
                    <td><code>${esc(p.txn_id)}</code></td>
                    <td><strong>${esc(p.donor_name)}</strong></td>
                    <td>${esc(getProjectName(db, p.project_id))}</td>
                    <td><strong>${fmtINR(p.amount)}</strong></td>
                    <td><span class="dm-status dm-status-${p.status === 'Success' ? 'active' : (p.status === 'Failed' ? 'lapsed' : 'inactive')}">${esc(p.status)}</span></td>
                    <td>
                      ${p.status === 'Pending' ? `
                        <button class="btn btn-primary btn-sm" onclick="dmSimulatePayment('${p.txn_id}', 'Success')">Simulate Success</button>
                        <button class="btn btn-secondary btn-sm" style="color:#b91c1c;" onclick="dmSimulatePayment('${p.txn_id}', 'Failed')">Simulate Fail</button>
                      ` : '<small style="color:#64748b;">Processed (Demo)</small>'}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.dmCreateDemoPayment = function () {
    const db = getDB();
    openDMModal('Create Demo Payment Request (DEMO MODE)', `
      <form id="dm-demo-pay-form" class="form-grid">
        <div class="form-group"><label class="form-label">Donor *</label><select id="dm-dp-donor" class="form-control">${db.donors.map(d => `<option value="${d.id}">${esc(d.full_name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Project *</label><select id="dm-dp-proj" class="form-control">${db.donor_projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
        <div class="form-group full-width"><label class="form-label">Amount (₹) *</label><input id="dm-dp-amt" type="number" min="1" class="form-control" required placeholder="e.g. 5000"></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Generate Demo Link</button>
        </div>
      </form>
    `);
    document.getElementById('dm-demo-pay-form').onsubmit = e => {
      e.preventDefault();
      const db2 = getDB();
      const donorId = Number(document.getElementById('dm-dp-donor').value);
      const donor = db2.donors.find(d => d.id === donorId);
      const txnId = `DEMO-RZP-${Date.now().toString().slice(-6)}`;
      db2.donor_demo_payments.unshift({
        txn_id: txnId,
        donor_id: donorId,
        donor_name: donor ? donor.full_name : 'Donor',
        project_id: Number(document.getElementById('dm-dp-proj').value),
        amount: Number(document.getElementById('dm-dp-amt').value),
        status: 'Pending',
        created_at: todayISO()
      });
      saveDB(db2);
      closeDMModal();
      notify(`Demo payment link generated: ${txnId}`);
      renderCurrentView();
    };
  };

  window.dmSimulatePayment = function (txnId, outcome) {
    const db = getDB();
    const p = db.donor_demo_payments.find(x => x.txn_id === txnId);
    if (!p) return;
    p.status = outcome;
    saveDB(db);
    if (outcome === 'Success') {
      recordSharedDonation({
        donor_id: p.donor_id,
        project_id: p.project_id,
        amount: p.amount,
        donation_date: todayISO(),
        payment_method: 'Razorpay DEMO MODE',
        payment_reference: p.txn_id,
        payment_status: 'Verified',
        is_demo: true
      });
    } else {
      notify(`Demo transaction ${txnId} simulated as FAILED.`, 'error');
    }
    renderCurrentView();
  };

  // ---------- 8. EXPORT & RECONCILIATION ----------
  function renderExportView(mount, db) {
    const refCounts = {};
    db.donations.forEach(d => {
      const k = d.payment_reference || '';
      if (k) refCounts[k] = (refCounts[k] || 0) + 1;
    });
    const finRefs = new Set(db.finance_records.map(f => f.reference_no));
    const reconRows = db.donations.map(d => ({
      d,
      duplicate: (refCounts[d.payment_reference] || 0) > 1,
      matched: finRefs.has(d.payment_reference) || finRefs.has(d.receipt_no)
    }));

    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader(
          'Export & Reconciliation',
          'Export live donor, donation & payment CSV/Excel files and identify matched, unmatched, or duplicate references.',
          `<button class="btn btn-primary" onclick="dmExportDonorsCSV()">Export Donors</button>
           <button class="btn btn-secondary" onclick="dmExportDonationsCSV()">Export Donations</button>`
        )}
        <div class="card">
          <div class="card-header"><h3 class="card-title">Payment Reconciliation Table</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Receipt</th><th>Donor</th><th>Amount</th><th>Date</th><th>Reference</th><th>Reconciliation</th></tr></thead>
              <tbody>
                ${reconRows.map(({ d, duplicate, matched }) => `
                  <tr>
                    <td><strong>${esc(d.receipt_no)}</strong></td>
                    <td>${esc(d.donor_name)}</td>
                    <td>${fmtINR(d.amount)}</td>
                    <td>${esc(d.donation_date)}</td>
                    <td><code>${esc(d.payment_reference || 'N/A')}</code></td>
                    <td>${duplicate ? '<span class="badge badge-yellow">Duplicate Ref</span>' : (matched ? '<span class="badge badge-green">Matched</span>' : '<span class="badge badge-blue">Unmatched</span>')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.dmExportDonorsCSV = function () {
    const db = getDB();
    downloadCSV('donors_export.csv', db.donors.map(d => {
      const m = computeDonorMetrics(d, db);
      return { ID: d.donor_code, Name: d.full_name, Email: d.email, Phone: d.phone, Type: d.donor_category, TotalDonated: m.total, Donations: m.count, Status: m.status };
    }));
  };

  window.dmExportDonationsCSV = function () {
    const db = getDB();
    downloadCSV('donations_export.csv', db.donations.map(d => ({
      Receipt: d.receipt_no, Donor: d.donor_name, Project: getProjectName(db, d.project_id), Amount: d.amount, Date: d.donation_date, Method: d.payment_method, Reference: d.payment_reference, Status: d.payment_status
    })));
  };

  // ---------- 9. MULTI-PROJECT SUPPORT ----------
  function renderProjectsView(mount, db) {
    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader('Multi-Project Support', 'Create projects, track targets vs collected amounts, and manage project status.', `<button class="btn btn-primary" onclick="dmOpenAddProjectModal()">+ New Project</button>`)}
        <div class="dm-card-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));">
          ${db.donor_projects.map(p => {
            const collected = db.donations.filter(d => Number(d.project_id) === p.id).reduce((s, d) => s + (Number(d.amount) || 0), 0);
            const pct = p.target_amount > 0 ? Math.min(100, Math.round((collected / p.target_amount) * 100)) : 0;
            return `
              <div class="card" style="padding:18px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <code style="color:#ea580c;font-weight:800;">${esc(p.code)}</code>
                  <span class="badge ${p.status === 'Active' ? 'badge-green' : 'badge-gray'}">${esc(p.status)}</span>
                </div>
                <h3 style="margin:8px 0 4px;font-size:16px;">${esc(p.name)}</h3>
                <p style="font-size:12px;color:#64748b;margin-bottom:12px;">${esc(p.description || '')}</p>
                <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;"><span>${fmtINR(collected)}</span><span style="color:#64748b;">Target: ${fmtINR(p.target_amount)}</span></div>
                <div style="background:#f1f5f9;border-radius:8px;height:10px;overflow:hidden;margin:6px 0 10px;"><div style="background:#ea580c;height:100%;width:${pct}%;"></div></div>
                <small style="color:#64748b;">${pct}% achieved</small>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  window.dmOpenAddProjectModal = function () {
    openDMModal('Create New Project', `
      <form id="dm-prj-form" class="form-grid">
        <div class="form-group"><label class="form-label">Project Name *</label><input id="dm-p-name" class="form-control" required></div>
        <div class="form-group"><label class="form-label">Target Amount (₹) *</label><input id="dm-p-target" type="number" min="1" class="form-control" required></div>
        <div class="form-group full-width"><label class="form-label">Description</label><textarea id="dm-p-desc" class="form-control" rows="2"></textarea></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Create Project</button>
        </div>
      </form>
    `);
    document.getElementById('dm-prj-form').onsubmit = e => {
      e.preventDefault();
      const db = getDB();
      const nextId = db.donor_projects.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
      db.donor_projects.push({
        id: nextId,
        code: `PRJ-${String(nextId).padStart(2, '0')}`,
        name: document.getElementById('dm-p-name').value.trim(),
        target_amount: Number(document.getElementById('dm-p-target').value),
        description: document.getElementById('dm-p-desc').value.trim(),
        status: 'Active'
      });
      saveDB(db);
      closeDMModal();
      notify('Project created.');
      renderCurrentView();
    };
  };

  // ---------- 10. DONATION CYCLE TRACKING ----------
  function renderCyclesView(mount, db) {
    mount.innerHTML = `
      <div class="dm-container">
        ${renderHeader('Donation Cycle Tracking', 'Track monthly donor cycles, prevent duplicate cycles, and auto-complete on verified payments.', `<button class="btn btn-primary" onclick="dmOpenAddCycleModal()">+ Add Monthly Cycle</button>`)}
        <div class="card">
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Donor</th><th>Cycle Month</th><th>Expected Amount</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${db.donor_cycles.length === 0 ? '<tr><td colspan="5" class="empty-state">No donation cycles created yet.</td></tr>' : db.donor_cycles.map(c => `
                  <tr>
                    <td><strong>${esc(c.donor_name)}</strong></td>
                    <td>${esc(c.month)}</td>
                    <td>${fmtINR(c.expected_amount)}</td>
                    <td><span class="dm-status dm-status-${c.status === 'Completed' ? 'active' : (c.status === 'Missed' ? 'lapsed' : 'inactive')}">${esc(c.status)}</span></td>
                    <td>${c.status !== 'Completed' ? `<button class="btn btn-secondary btn-sm" onclick="dmMarkCycle(${c.id}, 'Completed')">Mark Completed</button>` : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  window.dmOpenAddCycleModal = function () {
    const db = getDB();
    openDMModal('Add Monthly Donation Cycle', `
      <form id="dm-cyc-form" class="form-grid">
        <div class="form-group"><label class="form-label">Donor *</label><select id="dm-cy-donor" class="form-control">${db.donors.map(d => `<option value="${d.id}">${esc(d.full_name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Month *</label><input id="dm-cy-month" type="month" value="${todayISO().slice(0, 7)}" class="form-control" required></div>
        <div class="form-group full-width"><label class="form-label">Expected Amount (₹) *</label><input id="dm-cy-amt" type="number" min="1" class="form-control" required></div>
        <div class="form-group full-width" style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Cycle</button>
        </div>
      </form>
    `);
    document.getElementById('dm-cyc-form').onsubmit = e => {
      e.preventDefault();
      const db2 = getDB();
      const donorId = Number(document.getElementById('dm-cy-donor').value);
      const month = document.getElementById('dm-cy-month').value;
      if (db2.donor_cycles.some(x => x.donor_id === donorId && x.month === month)) {
        notify('Duplicate cycle prevented for this donor and month.', 'error');
        return;
      }
      const d = db2.donors.find(x => x.id === donorId);
      db2.donor_cycles.unshift({ id: Date.now(), donor_id: donorId, donor_name: d ? d.full_name : 'Donor', month, expected_amount: Number(document.getElementById('dm-cy-amt').value), status: 'Pending' });
      saveDB(db2);
      closeDMModal();
      notify('Monthly cycle added.');
      renderCurrentView();
    };
  };

  window.dmMarkCycle = function (id, status) {
    const db = getDB();
    const c = db.donor_cycles.find(x => x.id === id);
    if (c) { c.status = status; saveDB(db); }
    notify(`Cycle marked as ${status}.`);
    renderCurrentView();
  };
})();
