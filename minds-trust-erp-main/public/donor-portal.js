// =========================================================================
// MINDSKILLS / MINDS TRUST ERP – DONOR PORTAL (8 DONOR-FACING MODULES ONLY)
// Uses Shared Local Storage (MINDS_TRUST_ERP_DB_V4) | Donor-Scoped Views
// Razorpay DEMO MODE Only | Email & SMS Simulated | No WhatsApp Integration
// =========================================================================

(function () {
  'use strict';

  const STORAGE_KEY = 'MINDS_TRUST_ERP_DB_V4';
  const dpState = {
    search: '',
    projectFilter: 'ALL',
    statusFilter: 'ALL',
    dateFrom: '',
    dateTo: '',
    receiptSearch: '',
    notifCategory: 'ALL'
  };

  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const fmtINR = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  const todayISO = () => new Date().toISOString().slice(0, 10);

  function notify(msg, type = 'success') {
    if (typeof window.showToast === 'function') window.showToast(msg, type);
    else alert(msg);
  }

  function getDB() {
    let db = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) db = JSON.parse(raw);
    } catch (e) {
      console.warn('localStorage read warning:', e);
    }
    if (!db) db = structuredClone(window.MOCK_DATABASE_SEED || {});
    db.donors = Array.isArray(db.donors) ? db.donors : [];
    db.donations = Array.isArray(db.donations) ? db.donations : [];
    db.finance_records = Array.isArray(db.finance_records) ? db.finance_records : [];
    db.donor_tax_certificates = Array.isArray(db.donor_tax_certificates) ? db.donor_tax_certificates : [];
    db.donor_projects = Array.isArray(db.donor_projects) && db.donor_projects.length
      ? db.donor_projects
      : [
          { id: 1, code: 'PRJ-EDU-01', name: 'Student Education Support', target_amount: 500000, status: 'Active', description: 'Scholarships and vocational training cohorts.' },
          { id: 2, code: 'PRJ-VOC-02', name: 'Vocational Training & Skill Development', target_amount: 350000, status: 'Active', description: 'Hands-on digital and technical skill labs.' },
          { id: 3, code: 'PRJ-MED-03', name: 'Medical & Welfare Relief', target_amount: 250000, status: 'Active', description: 'Emergency healthcare and community aid.' }
        ];
    db.donor_cycles = Array.isArray(db.donor_cycles) ? db.donor_cycles : [];
    db.donor_notifications = Array.isArray(db.donor_notifications) ? db.donor_notifications : [];
    db.donor_support_requests = Array.isArray(db.donor_support_requests) ? db.donor_support_requests : [];
    db.donor_config = db.donor_config || {
      ngo_name: 'MINDS TRUST (Configure NGO Name)',
      ngo_address: 'Enter registered office address in Admin Settings',
      ngo_email: 'accounts@example-ngo.org',
      ngo_phone: '',
      ngo_pan: '',
      ngo_80g_reg: '',
      is_sample_mode: true
    };
    return db;
  }

  function saveDB(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      console.warn('localStorage write warning:', e);
    }
  }

  function getLoggedInDonor(db) {
    let session = null;
    try {
      const raw = sessionStorage.getItem('MINDS_TRUST_USER');
      if (raw) session = JSON.parse(raw);
    } catch (e) {
      session = null;
    }
    const found = session
      ? db.donors.find(d => d.user_id === session.id || (session.email && d.email && d.email.toLowerCase() === session.email.toLowerCase()))
      : null;
    return found || db.donors[0] || {
      id: 1, donor_code: 'DNR-8891', full_name: 'Donor User', email: '', phone: '', address: '', dob: ''
    };
  }

  function getDonorDonations(db, donor) {
    return db.donations.filter(x =>
      x.donor_id === donor.id || (donor.donor_code && x.donor_code === donor.donor_code)
    );
  }

  function getProjectName(db, projectId) {
    const p = db.donor_projects.find(x => x.id === Number(projectId));
    return p ? p.name : 'General Fund';
  }

  function ensureDonorNotifs(db, donor) {
    const existing = db.donor_notifications.filter(n => n.donor_id === donor.id);
    if (existing.length === 0) {
      db.donor_notifications.push({
        id: Date.now(),
        donor_id: donor.id,
        category: 'Announcement',
        channel: 'In-App / Email (Simulated)',
        title: 'Welcome to your Donor Portal',
        message: 'Track your donations, download sample 80G receipts, and manage recurring support here.',
        date: todayISO(),
        read: false
      });
      saveDB(db);
    }
  }

  // ---------- MODULE 1: DASHBOARD ----------
  window.dpRenderDashboard = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    ensureDonorNotifs(db, donor);
    const dons = getDonorDonations(db, donor);
    const total = dons.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const successCount = dons.filter(x => x.payment_status === 'Verified' || x.payment_status === 'Approved').length;
    const pendingCount = dons.filter(x => x.payment_status === 'Pending').length;
    const cycles = db.donor_cycles.filter(c => c.donor_id === donor.id && c.status !== 'Completed');
    const notifs = db.donor_notifications.filter(n => n.donor_id === donor.id).slice(0, 4);

    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header">
          <div>
            <h1 class="dm-title">Welcome, ${esc(donor.full_name)}</h1>
            <p class="dm-subtitle">Donor ID: <strong>${esc(donor.donor_code)}</strong> · Personal Donor Portal</p>
          </div>
          <div class="dm-header-actions">
            <button class="btn btn-primary" onclick="switchView('donate')"><span class="material-icons-round" style="font-size:16px;vertical-align:middle;margin-right:4px;">volunteer_activism</span> Quick Donate</button>
          </div>
        </div>

        <div class="dm-kpi-row">
          <div class="dm-kpi-card"><div class="dm-kpi-label">Total Donated</div><div class="dm-kpi-value">${fmtINR(total)}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Total Donations</div><div class="dm-kpi-value">${dons.length}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Successful</div><div class="dm-kpi-value" style="color:#16a34a;">${successCount}</div></div>
          <div class="dm-kpi-card"><div class="dm-kpi-label">Pending</div><div class="dm-kpi-value" style="color:#d97706;">${pendingCount}</div></div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px;">
          <div class="card">
            <div class="card-header" style="display:flex;justify-content:space-between;align-items:center;">
              <h3 class="card-title">Recent Donations</h3>
              <button class="btn btn-secondary btn-sm" onclick="switchView('my_donations')">View All</button>
            </div>
            <div class="table-responsive">
              <table class="data-table">
                <thead><tr><th>Receipt</th><th>Project</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  ${dons.length === 0 ? '<tr><td colspan="4" class="empty-state">No donations yet.</td></tr>' : dons.slice(0, 5).map(d => `
                    <tr><td><strong>${esc(d.receipt_no)}</strong></td><td>${esc(d.purpose_name || getProjectName(db, d.project_id))}</td><td><strong>${fmtINR(d.amount)}</strong></td><td><span class="badge ${d.payment_status === 'Verified' || d.payment_status === 'Approved' ? 'badge-green' : 'badge-yellow'}">${esc(d.payment_status)}</span></td></tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card" style="padding:18px;">
            <h3 class="card-title" style="margin-bottom:10px;">Upcoming Recurring & Notifications</h3>
            <p style="font-size:12.5px;color:#64748b;margin-bottom:10px;">Upcoming cycles: <strong>${cycles.length}</strong></p>
            ${notifs.map(n => `
              <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px;background:${n.read ? '#fff' : '#fff7ed'};">
                <div style="font-weight:700;font-size:12.5px;">${esc(n.title)}</div>
                <div style="font-size:12px;color:#475569;">${esc(n.message)}</div>
                <small style="color:#94a3b8;">${esc(n.date)} · ${esc(n.category)}</small>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  };

  // ---------- MODULE 2: MY PROFILE ----------
  window.dpRenderProfile = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header"><div><h1 class="dm-title">My Profile</h1><p class="dm-subtitle">Manage your personal details and contact information.</p></div></div>
        <div class="card" style="max-width:680px;padding:22px;">
          <form id="dp-profile-form" class="form-grid">
            <div class="form-group"><label class="form-label">Donor ID (Locked)</label><input class="form-control" value="${esc(donor.donor_code)}" disabled readonly></div>
            <div class="form-group"><label class="form-label">Full Name *</label><input id="dp-f-name" class="form-control" value="${esc(donor.full_name)}" required></div>
            <div class="form-group"><label class="form-label">Email Address *</label><input id="dp-f-email" type="email" class="form-control" value="${esc(donor.email)}" required></div>
            <div class="form-group"><label class="form-label">Phone Number *</label><input id="dp-f-phone" class="form-control" value="${esc(donor.phone)}" required></div>
            <div class="form-group"><label class="form-label">Date of Birth</label><input id="dp-f-dob" type="date" class="form-control" value="${esc(donor.dob || '')}"></div>
            <div class="form-group full-width"><label class="form-label">Address</label><textarea id="dp-f-addr" class="form-control" rows="2">${esc(donor.address || '')}</textarea></div>
            <div class="form-group full-width" style="border-top:1px dashed #e2e8f0;padding-top:12px;"><strong style="font-size:13px;">Change Password (Optional)</strong></div>
            <div class="form-group"><label class="form-label">New Password</label><input id="dp-f-pass" type="password" class="form-control" minlength="6" placeholder="Leave blank to keep current"></div>
            <div class="form-group"><label class="form-label">Confirm Password</label><input id="dp-f-pass2" type="password" class="form-control" minlength="6" placeholder="Re-enter new password"></div>
            <div class="form-group full-width" style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('dp-profile-form').onsubmit = e => {
      e.preventDefault();
      const p1 = document.getElementById('dp-f-pass').value;
      const p2 = document.getElementById('dp-f-pass2').value;
      if (p1 && p1 !== p2) { notify('Passwords do not match.', 'error'); return; }
      const db2 = getDB();
      const target = db2.donors.find(d => d.id === donor.id);
      if (target) {
        target.full_name = document.getElementById('dp-f-name').value.trim();
        target.email = document.getElementById('dp-f-email').value.trim();
        target.phone = document.getElementById('dp-f-phone').value.trim();
        target.dob = document.getElementById('dp-f-dob').value;
        target.address = document.getElementById('dp-f-addr').value.trim();
        saveDB(db2);
      }
      notify('Profile updated successfully.');
      window.dpRenderProfile(mount);
    };
  };

  // ---------- MODULE 3: MAKE A DONATION (RAZORPAY DEMO MODE) ----------
  window.dpRenderDonate = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    const activeProjects = db.donor_projects.filter(p => p.status !== 'Archived');
    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header"><div><h1 class="dm-title">Make a Donation (DEMO MODE)</h1><p class="dm-subtitle">Support an active NGO project using simulated Razorpay DEMO payments. No real money is collected.</p></div></div>
        <div class="dm-notice" style="background:#fff7ed;border-color:#fdba74;color:#9a3412;">
          <span class="material-icons-round">warning</span>
          <div><strong>DEMO MODE ONLY:</strong> Select an outcome below to simulate a Razorpay payment. No real bank debit or live payment occurs.</div>
        </div>
        <div class="card" style="max-width:740px;padding:24px;">
          <form id="dp-donate-form" class="form-grid">
            <div class="form-group full-width">
              <label class="form-label">Select Project *</label>
              <select id="dp-don-proj" class="form-control" required>
                ${activeProjects.map(p => `<option value="${p.id}">${esc(p.name)} (Target: ${fmtINR(p.target_amount)})</option>`).join('')}
              </select>
            </div>
            <div class="form-group full-width">
              <label class="form-label">Quick Amount</label>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${[500, 1000, 2500, 5000, 10000].map(a => `<button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('dp-don-amt').value=${a}">${fmtINR(a)}</button>`).join('')}
              </div>
            </div>
            <div class="form-group"><label class="form-label">Donation Amount (₹) *</label><input id="dp-don-amt" type="number" min="1" step="any" class="form-control" required placeholder="Enter amount"></div>
            <div class="form-group"><label class="form-label">Simulated Payment Outcome *</label>
              <select id="dp-don-outcome" class="form-control">
                <option value="Verified">Simulate Successful Payment (DEMO)</option>
                <option value="Pending">Simulate Pending Payment (DEMO)</option>
                <option value="Failed">Simulate Failed Payment (DEMO)</option>
              </select>
            </div>
            <div class="form-group full-width"><label class="form-label">Optional Message / Dedication</label><textarea id="dp-don-msg" class="form-control" rows="2" placeholder="Optional note..."></textarea></div>
            <div class="form-group full-width" style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Confirm DEMO Donation</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('dp-donate-form').onsubmit = e => {
      e.preventDefault();
      const amount = Number(document.getElementById('dp-don-amt').value);
      const projectId = Number(document.getElementById('dp-don-proj').value);
      const outcome = document.getElementById('dp-don-outcome').value;
      const msg = document.getElementById('dp-don-msg').value.trim();
      const ref = `DEMO-RZP-${Date.now().toString().slice(-6)}`;

      if (outcome === 'Failed') {
        const dbF = getDB();
        dbF.donor_notifications.unshift({ id: Date.now(), donor_id: donor.id, category: 'Payment', channel: 'Email (Simulated)', title: 'DEMO Payment Failed', message: `Simulated payment of ${fmtINR(amount)} (${ref}) failed. No money was charged.`, date: todayISO(), read: false });
        saveDB(dbF);
        notify(`DEMO Payment ${ref} simulated as FAILED.`, 'error');
        return;
      }

      const db2 = getDB();
      const projName = getProjectName(db2, projectId);
      const nextId = db2.donations.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
      const receiptNo = `REC-2026-${String(nextId).padStart(4, '0')}`;

      db2.donations.unshift({
        id: nextId,
        receipt_no: receiptNo,
        donor_id: donor.id,
        donor_name: donor.full_name,
        donor_code: donor.donor_code,
        project_id: projectId,
        purpose_name: projName,
        amount,
        donation_date: todayISO(),
        payment_method: 'Razorpay DEMO MODE',
        payment_reference: ref,
        payment_status: outcome,
        reason_description: msg,
        is_demo: true
      });
      if (outcome === 'Verified') {
        const fNext = db2.finance_records.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        db2.finance_records.unshift({
          id: fNext, transaction_id: `TXN-2026-${String(fNext).padStart(3, '0')}`,
          category: 'Donation Inflow', amount, transaction_date: todayISO(),
          payment_status: 'Completed', reference_no: ref, related_donor_id: donor.id,
          notes: `[DEMO MODE] Donation from ${donor.full_name} for ${projName}`
        });
      }
      db2.donor_notifications.unshift({
        id: Date.now(), donor_id: donor.id, category: 'Donation', channel: 'Email + SMS (Simulated)',
        title: outcome === 'Verified' ? 'DEMO Donation Confirmed' : 'DEMO Donation Pending',
        message: `${fmtINR(amount)} for ${projName} (${receiptNo}). Ref: ${ref}`,
        date: todayISO(), read: false
      });
      saveDB(db2);
      notify(`DEMO Donation ${receiptNo} (${outcome}) saved!`);
      window.switchView('my_donations');
    };
  };

  // ---------- MODULE 4: MY DONATIONS ----------
  window.dpRenderMyDonations = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    let dons = getDonorDonations(db, donor).filter(d => {
      if (dpState.statusFilter !== 'ALL' && d.payment_status !== dpState.statusFilter) return false;
      if (dpState.projectFilter !== 'ALL' && String(d.project_id) !== dpState.projectFilter) return false;
      if (dpState.dateFrom && d.donation_date < dpState.dateFrom) return false;
      if (dpState.dateTo && d.donation_date > dpState.dateTo) return false;
      if (dpState.search) {
        const q = dpState.search.toLowerCase();
        return [d.receipt_no, d.purpose_name, d.payment_reference, d.payment_method].some(v => String(v || '').toLowerCase().includes(q));
      }
      return true;
    });

    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header"><div><h1 class="dm-title">My Donations</h1><p class="dm-subtitle">Your personal donation history (scoped to ${esc(donor.donor_code)}).</p></div></div>
        <div class="dm-toolbar">
          <input class="form-control dm-search" placeholder="Search receipt, ref, project..." value="${esc(dpState.search)}" oninput="dpSetFilter('search', this.value, 'my_donations')">
          <select class="form-control" style="max-width:170px;" onchange="dpSetFilter('statusFilter', this.value, 'my_donations')">
            ${['ALL', 'Verified', 'Approved', 'Pending'].map(s => `<option value="${s}" ${dpState.statusFilter === s ? 'selected' : ''}>${s === 'ALL' ? 'All Statuses' : s}</option>`).join('')}
          </select>
          <select class="form-control" style="max-width:200px;" onchange="dpSetFilter('projectFilter', this.value, 'my_donations')">
            <option value="ALL">All Projects</option>
            ${db.donor_projects.map(p => `<option value="${p.id}" ${String(dpState.projectFilter) === String(p.id) ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
          <input type="date" class="form-control" style="max-width:160px;" value="${esc(dpState.dateFrom)}" onchange="dpSetFilter('dateFrom', this.value, 'my_donations')">
          <input type="date" class="form-control" style="max-width:160px;" value="${esc(dpState.dateTo)}" onchange="dpSetFilter('dateTo', this.value, 'my_donations')">
        </div>
        <div class="card">
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>ID / Receipt</th><th>Project</th><th>Amount</th><th>Date</th><th>Method</th><th>Reference</th><th>Status</th><th>Receipt</th></tr></thead>
              <tbody>
                ${dons.length === 0 ? '<tr><td colspan="8" class="empty-state">No donations found.</td></tr>' : dons.map(d => `
                  <tr>
                    <td><strong>${esc(d.receipt_no)}</strong></td>
                    <td>${esc(d.purpose_name || getProjectName(db, d.project_id))}</td>
                    <td><strong>${fmtINR(d.amount)}</strong></td>
                    <td>${esc(d.donation_date)}</td>
                    <td>${esc(d.payment_method || '—')}</td>
                    <td><code>${esc(d.payment_reference || '—')}</code></td>
                    <td><span class="badge ${d.payment_status === 'Verified' || d.payment_status === 'Approved' ? 'badge-green' : 'badge-yellow'}">${esc(d.payment_status)}</span></td>
                    <td><button class="btn btn-secondary btn-sm" onclick="dpPrintReceipt(${d.id})">PDF</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  };

  window.dpSetFilter = function (key, val, view) {
    dpState[key] = val;
    const mount = document.getElementById('portal-content-mount');
    if (view === 'my_donations') window.dpRenderMyDonations(mount);
    if (view === 'my_receipts') window.dpRenderMyReceipts(mount);
    if (view === 'notifications') window.dpRenderNotifications(mount);
  };

  // ---------- MODULE 5: MY 80G RECEIPTS ----------
  window.dpRenderMyReceipts = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    const cfg = db.donor_config;
    const dons = getDonorDonations(db, donor).filter(d => {
      if (!dpState.receiptSearch) return true;
      const q = dpState.receiptSearch.toLowerCase();
      return [d.receipt_no, d.payment_reference, d.purpose_name].some(v => String(v || '').toLowerCase().includes(q));
    });

    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header"><div><h1 class="dm-title">My 80G Receipts</h1><p class="dm-subtitle">Download printable PDF receipts for your donations.</p></div></div>
        <div class="dm-notice"><span class="material-icons-round">info</span><div>${cfg.ngo_80g_reg ? 'Configured NGO legal details are displayed on receipts.' : '<strong>DEMO / SAMPLE RECEIPTS:</strong> Official NGO 80G registration details are not configured yet; receipts are clearly marked as SAMPLE.'}</div></div>
        <div class="dm-toolbar"><input class="form-control dm-search" placeholder="Search receipt number or reference..." value="${esc(dpState.receiptSearch)}" oninput="dpSetFilter('receiptSearch', this.value, 'my_receipts')"></div>
        <div class="card">
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Receipt No</th><th>Donor</th><th>Amount</th><th>Date</th><th>Reference</th><th>Type</th><th>Download</th></tr></thead>
              <tbody>
                ${dons.length === 0 ? '<tr><td colspan="7" class="empty-state">No receipts available yet.</td></tr>' : dons.map(d => `
                  <tr>
                    <td><strong>${esc(d.receipt_no)}</strong></td>
                    <td>${esc(donor.full_name)}</td>
                    <td><strong>${fmtINR(d.amount)}</strong></td>
                    <td>${esc(d.donation_date)}</td>
                    <td><code>${esc(d.payment_reference || '—')}</code></td>
                    <td><span class="badge badge-yellow">${cfg.ngo_80g_reg && !d.is_demo ? 'Verified' : 'DEMO / SAMPLE'}</span></td>
                    <td><button class="btn btn-primary btn-sm" onclick="dpPrintReceipt(${d.id})">Print / PDF</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  };

  window.dpPrintReceipt = function (donationId) {
    if (typeof window.dmPrintReceipt === 'function') {
      window.dmPrintReceipt(donationId);
      return;
    }
    notify('Receipt viewer unavailable.', 'error');
  };

  // ---------- MODULE 6: RECURRING DONATIONS ----------
  window.dpRenderRecurring = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    const cycles = db.donor_cycles.filter(c => c.donor_id === donor.id);
    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header"><div><h1 class="dm-title">Recurring Donations</h1><p class="dm-subtitle">View your monthly donation cycles and request changes or cancellation.</p></div></div>
        <div class="dm-notice" style="background:#fff7ed;border-color:#fdba74;color:#9a3412;"><span class="material-icons-round">warning</span><div><strong>DEMO MODE:</strong> Recurring cycles are simulated for tracking. No real automatic bank debits occur.</div></div>
        <div class="card">
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Month</th><th>Expected Amount</th><th>Status</th><th>Request</th></tr></thead>
              <tbody>
                ${cycles.length === 0 ? '<tr><td colspan="4" class="empty-state">No recurring donation cycles configured for your account.</td></tr>' : cycles.map(c => `
                  <tr>
                    <td><strong>${esc(c.month)}</strong></td>
                    <td>${fmtINR(c.expected_amount)}</td>
                    <td><span class="dm-status dm-status-${c.status === 'Completed' ? 'active' : (c.status === 'Missed' ? 'lapsed' : 'inactive')}">${esc(c.status)}</span></td>
                    <td>
                      <button class="btn btn-secondary btn-sm" onclick="dpSubmitRecurringRequest('${esc(c.month)}', 'Change Amount')">Request Change</button>
                      <button class="btn btn-secondary btn-sm" style="color:#b91c1c;" onclick="dpSubmitRecurringRequest('${esc(c.month)}', 'Cancel')">Request Cancel</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  };

  window.dpSubmitRecurringRequest = function (month, action) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    db.donor_support_requests.unshift({
      id: Date.now(), donor_id: donor.id, donor_name: donor.full_name,
      category: 'Recurring Donation', subject: `${action} – Cycle ${month}`,
      message: `Donor requested to ${action.toLowerCase()} recurring cycle ${month}.`,
      date: todayISO(), status: 'Open'
    });
    saveDB(db);
    notify(`Request submitted to Support: ${action} (${month}).`);
  };

  // ---------- MODULE 7: NOTIFICATIONS ----------
  window.dpRenderNotifications = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    ensureDonorNotifs(db, donor);
    const list = db.donor_notifications.filter(n => n.donor_id === donor.id && (dpState.notifCategory === 'ALL' || n.category === dpState.notifCategory));
    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header">
          <div><h1 class="dm-title">Notifications</h1><p class="dm-subtitle">Donation confirmations, reminders, receipts, announcements & birthday greetings (Email/SMS simulated).</p></div>
          <div class="dm-header-actions"><button class="btn btn-secondary" onclick="dpMarkAllRead()">Mark All Read</button></div>
        </div>
        <div class="dm-toolbar">
          <select class="form-control" style="max-width:200px;" onchange="dpSetFilter('notifCategory', this.value, 'notifications')">
            ${['ALL', 'Donation', 'Payment', 'Receipt', 'Announcement', 'Birthday'].map(c => `<option value="${c}" ${dpState.notifCategory === c ? 'selected' : ''}>${c === 'ALL' ? 'All Categories' : c}</option>`).join('')}
          </select>
        </div>
        <div class="card" style="padding:16px;">
          ${list.length === 0 ? '<div class="empty-state">No notifications found.</div>' : list.map(n => `
            <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:10px;background:${n.read ? '#fff' : '#fff7ed'};display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
              <div>
                <div style="font-weight:800;font-size:13.5px;">${esc(n.title)} <span class="badge badge-blue" style="margin-left:6px;">${esc(n.category)}</span></div>
                <p style="font-size:12.5px;color:#475569;margin:4px 0;">${esc(n.message)}</p>
                <small style="color:#94a3b8;">${esc(n.date)} · ${esc(n.channel || 'Simulated')}</small>
              </div>
              ${!n.read ? `<button class="btn btn-secondary btn-sm" onclick="dpMarkRead(${n.id})">Mark Read</button>` : '<small style="color:#16a34a;font-weight:700;">Read</small>'}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  };

  window.dpMarkRead = function (id) {
    const db = getDB();
    const n = db.donor_notifications.find(x => x.id === id);
    if (n) { n.read = true; saveDB(db); }
    window.dpRenderNotifications(document.getElementById('portal-content-mount'));
  };

  window.dpMarkAllRead = function () {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    db.donor_notifications.filter(n => n.donor_id === donor.id).forEach(n => { n.read = true; });
    saveDB(db);
    notify('All notifications marked as read.');
    window.dpRenderNotifications(document.getElementById('portal-content-mount'));
  };

  // ---------- MODULE 8: SUPPORT & CONTACT ----------
  window.dpRenderSupport = function (mount) {
    const db = getDB();
    const donor = getLoggedInDonor(db);
    const cfg = db.donor_config;
    const reqs = db.donor_support_requests.filter(r => r.donor_id === donor.id);

    mount.innerHTML = `
      <div class="dm-container">
        <div class="dm-header"><div><h1 class="dm-title">Support & Contact</h1><p class="dm-subtitle">Get help with donations, 80G receipts, or demo payments.</p></div></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px;margin-bottom:20px;">
          <div class="card" style="padding:20px;">
            <h3 class="card-title" style="margin-bottom:10px;">NGO Contact Details</h3>
            <p style="font-size:13px;line-height:1.8;color:#334155;">
              <strong>Organization:</strong> ${esc(cfg.ngo_name)}<br>
              <strong>Email:</strong> ${esc(cfg.ngo_email || 'Not configured')}<br>
              <strong>Phone:</strong> ${esc(cfg.ngo_phone || 'Not configured')}<br>
              <strong>Address:</strong> ${esc(cfg.ngo_address || 'Not configured')}
            </p>
            <h4 style="margin:14px 0 6px;">Quick FAQ</h4>
            <ul style="font-size:12.5px;color:#475569;padding-left:18px;line-height:1.7;">
              <li>Receipts can be printed as PDF under <strong>My 80G Receipts</strong>.</li>
              <li>Payments in this prototype run in <strong>DEMO MODE</strong> (no real charge).</li>
              <li>Contact support to request recurring donation changes.</li>
            </ul>
          </div>
          <div class="card" style="padding:20px;">
            <h3 class="card-title" style="margin-bottom:10px;">Submit a Support Request</h3>
            <form id="dp-sup-form" class="form-grid">
              <div class="form-group full-width"><label class="form-label">Category</label>
                <select id="dp-s-cat" class="form-control"><option>Donation Assistance</option><option>Receipt Assistance</option><option>Payment Assistance</option><option>Recurring Donation</option><option>Other</option></select>
              </div>
              <div class="form-group full-width"><label class="form-label">Subject *</label><input id="dp-s-sub" class="form-control" required></div>
              <div class="form-group full-width"><label class="form-label">Description *</label><textarea id="dp-s-msg" class="form-control" rows="3" required></textarea></div>
              <div class="form-group full-width"><button type="submit" class="btn btn-primary">Submit Request</button></div>
            </form>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">My Support Requests (${reqs.length})</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Category</th><th>Subject</th><th>Status</th></tr></thead>
              <tbody>
                ${reqs.length === 0 ? '<tr><td colspan="4" class="empty-state">No support requests submitted yet.</td></tr>' : reqs.map(r => `
                  <tr><td>${esc(r.date)}</td><td>${esc(r.category)}</td><td><strong>${esc(r.subject)}</strong><br><small style="color:#64748b;">${esc(r.message)}</small></td><td><span class="badge badge-blue">${esc(r.status)}</span></td></tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    document.getElementById('dp-sup-form').onsubmit = e => {
      e.preventDefault();
      const db2 = getDB();
      db2.donor_support_requests.unshift({
        id: Date.now(), donor_id: donor.id, donor_name: donor.full_name,
        category: document.getElementById('dp-s-cat').value,
        subject: document.getElementById('dp-s-sub').value.trim(),
        message: document.getElementById('dp-s-msg').value.trim(),
        date: todayISO(), status: 'Open'
      });
      saveDB(db2);
      notify('Support request submitted.');
      window.dpRenderSupport(mount);
    };
  };
})();
