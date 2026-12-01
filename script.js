/* ==========================================================================
   IT TechGenie - Training Batch Management System
   Client-Side State, Validation, Attendance & LocalStorage Persistence
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'ittechgenie_tbms_v1';

  const VIEW_META = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Centralized training batches, trainer allocations, and attendance'
    },
    batches: {
      title: 'Training Batches',
      subtitle: 'Create, edit, filter, and manage active, upcoming, and completed batches'
    },
    participants: {
      title: 'Participants & Allocations',
      subtitle: 'Register corporate trainees and assign them to batches without duplicates'
    },
    attendance: {
      title: 'Attendance Tracking',
      subtitle: 'Mark session-wise attendance and review recorded training logs'
    },
    summaries: {
      title: 'Batch-Wise Attendance Summaries',
      subtitle: 'Monitor attendance percentages and participant-level compliance per batch'
    }
  };

  let state = null;
  let currentView = 'dashboard';
  let batchStatusFilter = 'all';
  let draftAttendance = {}; // { participantId: 'present' | 'late' | 'absent' }
  let pendingConfirmCallback = null;

  /* ------------------------------------------------------------------------
     Date & Formatting Helpers
     ------------------------------------------------------------------------ */
  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(baseDate, offset) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + offset);
    return toISODate(d);
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function formatDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function getBatchStatus(batch) {
    const today = todayISO();
    if (today < batch.startDate) return 'upcoming';
    if (today > batch.endDate) return 'completed';
    return 'active';
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     Seed Prototype Data & LocalStorage Persistence
     ------------------------------------------------------------------------ */
  function buildSeedData() {
    const now = new Date();
    const b1Start = addDays(now, -7);
    const b1End = addDays(now, 14);
    const b2Start = addDays(now, 10);
    const b2End = addDays(now, 31);
    const b3Start = addDays(now, -35);
    const b3End = addDays(now, -10);

    return {
      counters: { batch: 4, participant: 7 },
      batches: [
        {
          id: 'ITG-B-001',
          courseName: 'Azure DevOps & Terraform Infrastructure',
          trainerName: 'Priya Nair',
          startDate: b1Start,
          endDate: b1End,
          capacity: 20
        },
        {
          id: 'ITG-B-002',
          courseName: 'Kubernetes & Cloud-Native Microservices',
          trainerName: 'Rohan Kulkarni',
          startDate: b2Start,
          endDate: b2End,
          capacity: 15
        },
        {
          id: 'ITG-B-003',
          courseName: 'Python Automation & CI/CD Pipelines',
          trainerName: 'Ananya Sharma',
          startDate: b3Start,
          endDate: b3End,
          capacity: 18
        }
      ],
      participants: [
        { id: 'ITG-P-001', name: 'Arjun Mehta', email: 'arjun.mehta@fincore.in', org: 'FinCore Technologies' },
        { id: 'ITG-P-002', name: 'Sneha Iyer', email: 'sneha.iyer@fincore.in', org: 'FinCore Technologies' },
        { id: 'ITG-P-003', name: 'Karthik Reddy', email: 'karthik.reddy@cloudaxis.io', org: 'CloudAxis Systems' },
        { id: 'ITG-P-004', name: 'Divya Menon', email: 'divya.menon@cloudaxis.io', org: 'CloudAxis Systems' },
        { id: 'ITG-P-005', name: 'Vikram Joshi', email: 'vikram.joshi@nexabank.com', org: 'NexaBank India' },
        { id: 'ITG-P-006', name: 'Meera Krishnan', email: 'meera.krishnan@nexabank.com', org: 'NexaBank India' }
      ],
      allocations: [
        { batchId: 'ITG-B-001', participantId: 'ITG-P-001' },
        { batchId: 'ITG-B-001', participantId: 'ITG-P-002' },
        { batchId: 'ITG-B-001', participantId: 'ITG-P-003' },
        { batchId: 'ITG-B-002', participantId: 'ITG-P-004' },
        { batchId: 'ITG-B-002', participantId: 'ITG-P-005' },
        { batchId: 'ITG-B-003', participantId: 'ITG-P-001' },
        { batchId: 'ITG-B-003', participantId: 'ITG-P-005' },
        { batchId: 'ITG-B-003', participantId: 'ITG-P-006' }
      ],
      attendance: [
        {
          id: 'ATT-1',
          batchId: 'ITG-B-001',
          date: addDays(now, -5),
          records: { 'ITG-P-001': 'present', 'ITG-P-002': 'present', 'ITG-P-003': 'late' }
        },
        {
          id: 'ATT-2',
          batchId: 'ITG-B-001',
          date: addDays(now, -2),
          records: { 'ITG-P-001': 'present', 'ITG-P-002': 'absent', 'ITG-P-003': 'present' }
        },
        {
          id: 'ATT-3',
          batchId: 'ITG-B-003',
          date: addDays(now, -20),
          records: { 'ITG-P-001': 'present', 'ITG-P-005': 'present', 'ITG-P-006': 'present' }
        },
        {
          id: 'ATT-4',
          batchId: 'ITG-B-003',
          date: addDays(now, -15),
          records: { 'ITG-P-001': 'present', 'ITG-P-005': 'late', 'ITG-P-006': 'absent' }
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.batches) && Array.isArray(parsed.participants)) {
          state = parsed;
          return;
        }
      }
    } catch (err) {
      console.warn('Unable to read localStorage, loading seed data:', err);
    }
    state = buildSeedData();
    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Failed to save data to browser storage.', 'error');
    }
  }

  /* ------------------------------------------------------------------------
     Unique ID Generation
     ------------------------------------------------------------------------ */
  function generateUniqueBatchId() {
    let seq = state.counters.batch || 1;
    let candidate = '';
    do {
      candidate = `ITG-B-${String(seq).padStart(3, '0')}`;
      seq += 1;
    } while (state.batches.some((b) => b.id === candidate));
    return { id: candidate, nextSeq: seq };
  }

  function generateUniqueParticipantId() {
    let seq = state.counters.participant || 1;
    let candidate = '';
    do {
      candidate = `ITG-P-${String(seq).padStart(3, '0')}`;
      seq += 1;
    } while (state.participants.some((p) => p.id === candidate));
    return { id: candidate, nextSeq: seq };
  }

  /* ------------------------------------------------------------------------
     Domain Queries & Computations
     ------------------------------------------------------------------------ */
  function getEnrolledParticipants(batchId) {
    const ids = state.allocations
      .filter((a) => a.batchId === batchId)
      .map((a) => a.participantId);
    return state.participants.filter((p) => ids.includes(p.id));
  }

  function getParticipantBatches(participantId) {
    const batchIds = state.allocations
      .filter((a) => a.participantId === participantId)
      .map((a) => a.batchId);
    return state.batches.filter((b) => batchIds.includes(b.id));
  }

  function isParticipantInBatch(batchId, participantId) {
    return state.allocations.some(
      (a) => a.batchId === batchId && a.participantId === participantId
    );
  }

  function computeBatchAttendanceStats(batchId) {
    const sessions = state.attendance.filter((s) => s.batchId === batchId);
    let present = 0;
    let late = 0;
    let absent = 0;
    sessions.forEach((session) => {
      Object.values(session.records).forEach((status) => {
        if (status === 'present') present += 1;
        else if (status === 'late') late += 1;
        else if (status === 'absent') absent += 1;
      });
    });
    const totalMarks = present + late + absent;
    const rate = totalMarks > 0 ? Math.round(((present + late) / totalMarks) * 100) : 0;
    return {
      sessionCount: sessions.length,
      present,
      late,
      absent,
      totalMarks,
      rate
    };
  }

  function getRateClass(rate) {
    if (rate >= 80) return 'good';
    if (rate >= 60) return 'warn';
    return 'low';
  }

  /* ------------------------------------------------------------------------
     UI Helpers (Modals, Toasts, Errors)
     ------------------------------------------------------------------------ */
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function setFormError(elId, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (message) {
      el.textContent = message;
      el.classList.add('visible');
    } else {
      el.textContent = '';
      el.classList.remove('visible');
    }
  }

  function openModal(modalId) {
    const overlay = document.getElementById(modalId);
    if (overlay) overlay.hidden = false;
  }

  function closeModal(modalId) {
    const overlay = document.getElementById(modalId);
    if (overlay) overlay.hidden = true;
  }

  function openConfirm(title, message, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    pendingConfirmCallback = onConfirm;
    openModal('confirm-modal');
  }

  /* ------------------------------------------------------------------------
     Navigation
     ------------------------------------------------------------------------ */
  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    const meta = VIEW_META[viewName] || VIEW_META.dashboard;
    document.getElementById('page-title').textContent = meta.title;
    document.getElementById('page-subtitle').textContent = meta.subtitle;

    // Close mobile sidebar if open
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');

    renderAll();
  }

  /* ------------------------------------------------------------------------
     Render Functions
     ------------------------------------------------------------------------ */
  function renderAll() {
    renderDashboard();
    renderBatchesTable();
    renderParticipantsView();
    renderAttendanceView();
    renderSummariesTable();
  }

  function renderDashboard() {
    const statuses = state.batches.map(getBatchStatus);
    const activeCount = statuses.filter((s) => s === 'active').length;
    const upcomingCount = statuses.filter((s) => s === 'upcoming').length;
    const completedCount = statuses.filter((s) => s === 'completed').length;

    let totalAttended = 0;
    let totalMarks = 0;
    state.batches.forEach((b) => {
      const stats = computeBatchAttendanceStats(b.id);
      totalAttended += stats.present + stats.late;
      totalMarks += stats.totalMarks;
    });
    const overallRate = totalMarks > 0 ? Math.round((totalAttended / totalMarks) * 100) : 0;

    document.getElementById('kpi-total-batches').textContent = state.batches.length;
    document.getElementById('kpi-active-batches').textContent = activeCount;
    document.getElementById('kpi-upcoming-batches').textContent = upcomingCount;
    document.getElementById('kpi-completed-batches').textContent = completedCount;
    document.getElementById('kpi-total-participants').textContent = state.participants.length;
    document.getElementById('kpi-avg-attendance').textContent = `${overallRate}%`;

    // Active & Upcoming list
    const batchContainer = document.getElementById('dashboard-batches-list');
    const highlighted = state.batches
      .filter((b) => {
        const st = getBatchStatus(b);
        return st === 'active' || st === 'upcoming';
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    if (highlighted.length === 0) {
      batchContainer.innerHTML = '<div class="empty-state">No active or upcoming batches scheduled.</div>';
    } else {
      batchContainer.innerHTML = `<div class="dash-list">${highlighted
        .map((b) => {
          const st = getBatchStatus(b);
          const enrolled = getEnrolledParticipants(b.id).length;
          return `
            <div class="dash-item">
              <div>
                <div class="cell-primary">${escapeHTML(b.courseName)}</div>
                <div class="cell-sub">${escapeHTML(b.id)} &middot; Trainer: ${escapeHTML(b.trainerName)} &middot; ${formatDate(b.startDate)}  ${formatDate(b.endDate)}</div>
              </div>
              <div style="text-align:right">
                <span class="badge badge-${st}">${st}</span>
                <div class="cell-sub" style="margin-top:4px">${enrolled}/${b.capacity} seats</div>
              </div>
            </div>
          `;
        })
        .join('')}</div>`;
    }

    // Attendance Snapshot
    const attContainer = document.getElementById('dashboard-attendance-list');
    if (state.batches.length === 0) {
      attContainer.innerHTML = '<div class="empty-state">Create a training batch to track attendance.</div>';
    } else {
      attContainer.innerHTML = `<div class="dash-list">${state.batches
        .map((b) => {
          const stats = computeBatchAttendanceStats(b.id);
          const rateCls = stats.totalMarks > 0 ? getRateClass(stats.rate) : '';
          return `
            <div class="dash-item">
              <div style="flex:1">
                <div class="cell-primary">${escapeHTML(b.courseName)}</div>
                <div class="cell-sub">${escapeHTML(b.id)} &middot; ${stats.sessionCount} session(s) logged</div>
              </div>
              <div class="progress-wrap">
                <div class="progress-label">
                  <span>Attendance</span>
                  <span>${stats.totalMarks > 0 ? `${stats.rate}%` : 'N/A'}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill ${rateCls}" style="width:${stats.rate}%"></div>
                </div>
              </div>
            </div>
          `;
        })
        .join('')}</div>`;
    }
  }

  function renderBatchesTable() {
    const tbody = document.getElementById('batches-table-body');
    const query = (document.getElementById('batch-search').value || '').trim().toLowerCase();

    const filtered = state.batches.filter((b) => {
      const status = getBatchStatus(b);
      if (batchStatusFilter !== 'all' && status !== batchStatusFilter) return false;
      if (!query) return true;
      return (
        b.id.toLowerCase().includes(query) ||
        b.courseName.toLowerCase().includes(query) ||
        b.trainerName.toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">No training batches match the current filter.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((b) => {
        const status = getBatchStatus(b);
        const enrolled = getEnrolledParticipants(b.id).length;
        const pct = Math.min(100, Math.round((enrolled / b.capacity) * 100));
        return `
          <tr>
            <td><span class="code-id">${escapeHTML(b.id)}</span></td>
            <td>
              <div class="cell-primary">${escapeHTML(b.courseName)}</div>
              <div class="cell-sub">Trainer: ${escapeHTML(b.trainerName)}</div>
            </td>
            <td>
              <div>${formatDate(b.startDate)}</div>
              <div class="cell-sub">to ${formatDate(b.endDate)}</div>
            </td>
            <td><span class="badge badge-${status}">${status}</span></td>
            <td>
              <div class="progress-wrap">
                <div class="progress-label">
                  <span>${enrolled} / ${b.capacity}</span>
                  <span>${pct}%</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </td>
            <td class="text-right">
              <div class="inline-actions" style="justify-content:flex-end">
                <button class="btn btn-secondary btn-sm" data-action="allocate-batch" data-id="${escapeHTML(b.id)}" type="button">Roster</button>
                <button class="btn btn-secondary btn-sm" data-action="edit-batch" data-id="${escapeHTML(b.id)}" type="button">Edit</button>
                <button class="btn btn-ghost btn-sm" data-action="delete-batch" data-id="${escapeHTML(b.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderParticipantsView() {
    // Sync batch filter dropdown
    const filterSelect = document.getElementById('participant-batch-filter');
    const prevFilter = filterSelect.value || 'all';
    filterSelect.innerHTML =
      '<option value="all">All Batches</option>' +
      state.batches
        .map((b) => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)}</option>`)
        .join('');
    filterSelect.value = state.batches.some((b) => b.id === prevFilter) ? prevFilter : 'all';

    const tbody = document.getElementById('participants-table-body');
    const query = (document.getElementById('participant-search').value || '').trim().toLowerCase();
    const batchFilter = filterSelect.value;

    const filtered = state.participants.filter((p) => {
      if (batchFilter !== 'all' && !isParticipantInBatch(batchFilter, p.id)) return false;
      if (!query) return true;
      return (
        p.id.toLowerCase().includes(query) ||
        p.name.toLowerCase().includes(query) ||
        p.email.toLowerCase().includes(query) ||
        p.org.toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">No participants found. Register a new participant to get started.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((p) => {
        const batches = getParticipantBatches(p.id);
        const chipsHTML =
          batches.length > 0
            ? `<div class="chip-list">${batches
                .map(
                  (b) => `
                  <span class="chip" title="${escapeHTML(b.courseName)}">
                    ${escapeHTML(b.id)}
                    <button type="button" data-action="unassign" data-batch-id="${escapeHTML(b.id)}" data-participant-id="${escapeHTML(p.id)}" aria-label="Remove from ${escapeHTML(b.id)}">&times;</button>
                  </span>
                `
                )
                .join('')}</div>`
            : '<span class="muted-text">Unassigned</span>';

        return `
          <tr>
            <td><span class="code-id">${escapeHTML(p.id)}</span></td>
            <td>
              <div class="cell-primary">${escapeHTML(p.name)}</div>
              <div class="cell-sub">${escapeHTML(p.email)}</div>
            </td>
            <td>${escapeHTML(p.org)}</td>
            <td>${chipsHTML}</td>
            <td class="text-right">
              <div class="inline-actions" style="justify-content:flex-end">
                <button class="btn btn-secondary btn-sm" data-action="edit-participant" data-id="${escapeHTML(p.id)}" type="button">Edit</button>
                <button class="btn btn-ghost btn-sm" data-action="delete-participant" data-id="${escapeHTML(p.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAttendanceView() {
    const batchSelect = document.getElementById('att-batch-select');
    const dateInput = document.getElementById('att-date-input');
    const prevBatchId = batchSelect.value;

    if (state.batches.length === 0) {
      batchSelect.innerHTML = '<option value="">No batches available</option>';
      document.getElementById('att-batch-meta').textContent = 'Create a batch first';
      document.getElementById('attendance-roster-body').innerHTML =
        '<tr><td colspan="4"><div class="empty-state">No training batches available.</div></td></tr>';
      renderAttendanceHistory();
      return;
    }

    batchSelect.innerHTML = state.batches
      .map((b) => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)}</option>`)
      .join('');
    batchSelect.value = state.batches.some((b) => b.id === prevBatchId) ? prevBatchId : state.batches[0].id;

    if (!dateInput.value) {
      dateInput.value = todayISO();
    }

    loadAttendanceRoster();
    renderAttendanceHistory();
  }

  function loadAttendanceRoster() {
    const batchId = document.getElementById('att-batch-select').value;
    const sessionDate = document.getElementById('att-date-input').value;
    const metaEl = document.getElementById('att-batch-meta');
    const tbody = document.getElementById('attendance-roster-body');
    setFormError('attendance-error', '');

    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) {
      metaEl.textContent = 'Select a batch';
      tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state">Select a batch to mark attendance.</div></td></tr>';
      return;
    }

    metaEl.textContent = `${formatDate(batch.startDate)}  ${formatDate(batch.endDate)} (${batch.trainerName})`;

    const enrolled = getEnrolledParticipants(batchId);
    if (enrolled.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="4"><div class="empty-state">No participants allocated to this batch yet. Allocate trainees first.</div></td></tr>';
      draftAttendance = {};
      return;
    }

    const existing = state.attendance.find((s) => s.batchId === batchId && s.date === sessionDate);
    draftAttendance = {};
    enrolled.forEach((p) => {
      draftAttendance[p.id] = existing && existing.records[p.id] ? existing.records[p.id] : 'present';
    });

    renderAttendanceRosterRows(enrolled);
  }

  function renderAttendanceRosterRows(enrolled) {
    const tbody = document.getElementById('attendance-roster-body');
    tbody.innerHTML = enrolled
      .map((p) => {
        const status = draftAttendance[p.id] || 'present';
        return `
          <tr>
            <td><span class="code-id">${escapeHTML(p.id)}</span></td>
            <td class="cell-primary">${escapeHTML(p.name)}</td>
            <td>${escapeHTML(p.org)}</td>
            <td>
              <div class="att-radio-group" data-participant-id="${escapeHTML(p.id)}">
                <button type="button" class="att-option ${status === 'present' ? 'selected-present' : ''}" data-att-status="present">Present</button>
                <button type="button" class="att-option ${status === 'late' ? 'selected-late' : ''}" data-att-status="late">Late</button>
                <button type="button" class="att-option ${status === 'absent' ? 'selected-absent' : ''}" data-att-status="absent">Absent</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderAttendanceHistory() {
    const tbody = document.getElementById('attendance-history-body');
    if (state.attendance.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7"><div class="empty-state">No attendance sessions recorded yet.</div></td></tr>';
      return;
    }

    const sorted = [...state.attendance].sort((a, b) => b.date.localeCompare(a.date));
    tbody.innerHTML = sorted
      .map((session) => {
        const batch = state.batches.find((b) => b.id === session.batchId);
        const vals = Object.values(session.records);
        const present = vals.filter((v) => v === 'present').length;
        const late = vals.filter((v) => v === 'late').length;
        const absent = vals.filter((v) => v === 'absent').length;
        const total = vals.length;
        const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

        return `
          <tr>
            <td class="cell-primary">${formatDate(session.date)}</td>
            <td>
              <span class="code-id">${escapeHTML(session.batchId)}</span>
              <span class="cell-sub" style="margin-left:6px">${batch ? escapeHTML(batch.courseName) : 'Removed Batch'}</span>
            </td>
            <td>${present}</td>
            <td>${late}</td>
            <td>${absent}</td>
            <td><strong>${rate}%</strong></td>
            <td class="text-right">
              <div class="inline-actions" style="justify-content:flex-end">
                <button class="btn btn-secondary btn-sm" data-action="edit-session" data-id="${escapeHTML(session.id)}" type="button">Edit</button>
                <button class="btn btn-ghost btn-sm" data-action="delete-session" data-id="${escapeHTML(session.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderSummariesTable() {
    const tbody = document.getElementById('summaries-table-body');
    if (state.batches.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="8"><div class="empty-state">No batches available for attendance summary.</div></td></tr>';
      return;
    }

    tbody.innerHTML = state.batches
      .map((b) => {
        const status = getBatchStatus(b);
        const enrolledCount = getEnrolledParticipants(b.id).length;
        const stats = computeBatchAttendanceStats(b.id);
        const rateCls = stats.totalMarks > 0 ? getRateClass(stats.rate) : '';

        return `
          <tr>
            <td><span class="code-id">${escapeHTML(b.id)}</span></td>
            <td>
              <div class="cell-primary">${escapeHTML(b.courseName)}</div>
              <div class="cell-sub">Trainer: ${escapeHTML(b.trainerName)}</div>
            </td>
            <td><span class="badge badge-${status}">${status}</span></td>
            <td>${enrolledCount} / ${b.capacity}</td>
            <td>${stats.sessionCount}</td>
            <td>
              <span style="color:var(--success);font-weight:600">${stats.present}P</span> /
              <span style="color:var(--warning);font-weight:600">${stats.late}L</span> /
              <span style="color:var(--danger);font-weight:600">${stats.absent}A</span>
            </td>
            <td>
              <div class="progress-wrap">
                <div class="progress-label">
                  <span>${stats.totalMarks > 0 ? `${stats.rate}%` : 'No logs'}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill ${rateCls}" style="width:${stats.rate}%"></div>
                </div>
              </div>
            </td>
            <td class="text-right">
              <button class="btn btn-secondary btn-sm" data-action="view-breakdown" data-id="${escapeHTML(b.id)}" type="button">Breakdown</button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Batch CRUD Handlers
     ------------------------------------------------------------------------ */
  function openBatchModal(editBatchId = null) {
    setFormError('batch-form-error', '');
    const form = document.getElementById('batch-form');
    form.reset();

    if (editBatchId) {
      const batch = state.batches.find((b) => b.id === editBatchId);
      if (!batch) return;
      document.getElementById('batch-modal-title').textContent = 'Edit Training Batch';
      document.getElementById('batch-submit-btn').textContent = 'Update Batch';
      document.getElementById('batch-edit-id').value = batch.id;
      document.getElementById('batch-id').value = batch.id;
      document.getElementById('batch-course').value = batch.courseName;
      document.getElementById('batch-trainer').value = batch.trainerName;
      document.getElementById('batch-start').value = batch.startDate;
      document.getElementById('batch-end').value = batch.endDate;
      document.getElementById('batch-capacity').value = batch.capacity;
    } else {
      const { id } = generateUniqueBatchId();
      document.getElementById('batch-modal-title').textContent = 'Create Training Batch';
      document.getElementById('batch-submit-btn').textContent = 'Create Batch';
      document.getElementById('batch-edit-id').value = '';
      document.getElementById('batch-id').value = id;
      document.getElementById('batch-start').value = todayISO();
      document.getElementById('batch-end').value = addDays(new Date(), 14);
      document.getElementById('batch-capacity').value = 20;
    }

    openModal('batch-modal');
  }

  function handleBatchSubmit(e) {
    e.preventDefault();
    setFormError('batch-form-error', '');

    const editId = document.getElementById('batch-edit-id').value.trim();
    const courseName = document.getElementById('batch-course').value.trim();
    const trainerName = document.getElementById('batch-trainer').value.trim();
    const startDate = document.getElementById('batch-start').value;
    const endDate = document.getElementById('batch-end').value;
    const capacity = Number(document.getElementById('batch-capacity').value);

    // Input Validation
    if (!courseName || courseName.length < 3) {
      return setFormError('batch-form-error', 'Please enter a valid course name (at least 3 characters).');
    }
    if (!trainerName || trainerName.length < 2) {
      return setFormError('batch-form-error', 'Please enter the assigned trainer name.');
    }
    if (!startDate || !endDate) {
      return setFormError('batch-form-error', 'Both start date and end date are required.');
    }
    if (endDate < startDate) {
      return setFormError('batch-form-error', 'End date must be on or after the start date.');
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      return setFormError('batch-form-error', 'Batch capacity must be a whole number between 1 and 500.');
    }

    if (editId) {
      const enrolledCount = getEnrolledParticipants(editId).length;
      if (capacity < enrolledCount) {
        return setFormError(
          'batch-form-error',
          `Capacity cannot be less than currently enrolled participants (${enrolledCount}).`
        );
      }
      const batch = state.batches.find((b) => b.id === editId);
      if (batch) {
        batch.courseName = courseName;
        batch.trainerName = trainerName;
        batch.startDate = startDate;
        batch.endDate = endDate;
        batch.capacity = capacity;
      }
      saveState();
      closeModal('batch-modal');
      renderAll();
      showToast(`Batch ${editId} updated.`);
    } else {
      const { id, nextSeq } = generateUniqueBatchId();
      state.counters.batch = nextSeq;
      state.batches.push({
        id,
        courseName,
        trainerName,
        startDate,
        endDate,
        capacity
      });
      saveState();
      closeModal('batch-modal');
      renderAll();
      showToast(`Training batch ${id} created.`);
    }
  }

  function deleteBatch(batchId) {
    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) return;
    openConfirm(
      'Delete Training Batch',
      `Delete batch ${batch.id} (${batch.courseName})? All participant allocations and attendance logs for this batch will also be removed.`,
      () => {
        state.batches = state.batches.filter((b) => b.id !== batchId);
        state.allocations = state.allocations.filter((a) => a.batchId !== batchId);
        state.attendance = state.attendance.filter((s) => s.batchId !== batchId);
        saveState();
        renderAll();
        showToast(`Batch ${batchId} deleted.`);
      }
    );
  }

  /* ------------------------------------------------------------------------
     Participant CRUD & Duplicate-Protected Allocation Handlers
     ------------------------------------------------------------------------ */
  function openParticipantModal(editParticipantId = null) {
    setFormError('participant-form-error', '');
    const form = document.getElementById('participant-form');
    form.reset();

    const batchSelect = document.getElementById('participant-batch');
    batchSelect.innerHTML =
      '<option value=""> Do not assign yet </option>' +
      state.batches
        .map((b) => {
          const enrolled = getEnrolledParticipants(b.id).length;
          return `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)} (${enrolled}/${b.capacity})</option>`;
        })
        .join('');

    const initialBatchWrap = document.getElementById('participant-initial-batch-wrap');

    if (editParticipantId) {
      const p = state.participants.find((item) => item.id === editParticipantId);
      if (!p) return;
      document.getElementById('participant-modal-title').textContent = 'Edit Participant';
      document.getElementById('participant-submit-btn').textContent = 'Update Participant';
      document.getElementById('participant-edit-id').value = p.id;
      document.getElementById('participant-id').value = p.id;
      document.getElementById('participant-name').value = p.name;
      document.getElementById('participant-email').value = p.email;
      document.getElementById('participant-org').value = p.org;
      initialBatchWrap.style.display = 'none';
    } else {
      const { id } = generateUniqueParticipantId();
      document.getElementById('participant-modal-title').textContent = 'Register Participant';
      document.getElementById('participant-submit-btn').textContent = 'Register Participant';
      document.getElementById('participant-edit-id').value = '';
      document.getElementById('participant-id').value = id;
      initialBatchWrap.style.display = 'flex';
    }

    openModal('participant-modal');
  }

  function handleParticipantSubmit(e) {
    e.preventDefault();
    setFormError('participant-form-error', '');

    const editId = document.getElementById('participant-edit-id').value.trim();
    const name = document.getElementById('participant-name').value.trim();
    const email = document.getElementById('participant-email').value.trim().toLowerCase();
    const org = document.getElementById('participant-org').value.trim();
    const selectedBatchId = document.getElementById('participant-batch').value;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name || name.length < 2) {
      return setFormError('participant-form-error', 'Please enter the participant full name.');
    }
    if (!emailRegex.test(email)) {
      return setFormError('participant-form-error', 'Please enter a valid corporate email address.');
    }
    if (!org) {
      return setFormError('participant-form-error', 'Please enter the corporate client or department.');
    }

    // Prevent duplicate participant emails across registry
    const emailConflict = state.participants.find(
      (p) => p.email.toLowerCase() === email && p.id !== editId
    );
    if (emailConflict) {
      return setFormError(
        'participant-form-error',
        `A participant with email "${email}" is already registered (${emailConflict.id}  ${emailConflict.name}).`
      );
    }

    if (editId) {
      const p = state.participants.find((item) => item.id === editId);
      if (p) {
        p.name = name;
        p.email = email;
        p.org = org;
      }
      saveState();
      closeModal('participant-modal');
      renderAll();
      showToast(`Participant ${editId} updated.`);
    } else {
      // Validate optional initial batch capacity before saving
      if (selectedBatchId) {
        const batch = state.batches.find((b) => b.id === selectedBatchId);
        if (batch && getEnrolledParticipants(batch.id).length >= batch.capacity) {
          return setFormError(
            'participant-form-error',
            `Batch ${batch.id} is already at full capacity (${batch.capacity}/${batch.capacity}).`
          );
        }
      }

      const { id, nextSeq } = generateUniqueParticipantId();
      state.counters.participant = nextSeq;
      state.participants.push({ id, name, email, org });

      if (selectedBatchId) {
        state.allocations.push({ batchId: selectedBatchId, participantId: id });
      }

      saveState();
      closeModal('participant-modal');
      renderAll();
      showToast(
        selectedBatchId
          ? `Participant ${id} registered and allocated to ${selectedBatchId}.`
          : `Participant ${id} registered.`
      );
    }
  }

  function deleteParticipant(participantId) {
    const p = state.participants.find((item) => item.id === participantId);
    if (!p) return;
    openConfirm(
      'Delete Participant',
      `Delete participant ${p.id} (${p.name})? Their batch allocations and attendance entries will also be removed.`,
      () => {
        state.participants = state.participants.filter((item) => item.id !== participantId);
        state.allocations = state.allocations.filter((a) => a.participantId !== participantId);
        state.attendance.forEach((session) => {
          delete session.records[participantId];
        });
        saveState();
        renderAll();
        showToast(`Participant ${participantId} deleted.`);
      }
    );
  }

  function openAllocationModal(preselectedBatchId = null) {
    setFormError('alloc-form-error', '');
    const batchSelect = document.getElementById('alloc-batch-select');
    const participantSelect = document.getElementById('alloc-participant-select');

    if (state.batches.length === 0) {
      showToast('Create a training batch before allocating participants.', 'error');
      return;
    }

    batchSelect.innerHTML = state.batches
      .map((b) => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.id)}  ${escapeHTML(b.courseName)}</option>`)
      .join('');
    if (preselectedBatchId && state.batches.some((b) => b.id === preselectedBatchId)) {
      batchSelect.value = preselectedBatchId;
    }

    participantSelect.innerHTML =
      state.participants.length > 0
        ? state.participants
            .map((p) => `<option value="${escapeHTML(p.id)}">${escapeHTML(p.id)}  ${escapeHTML(p.name)} (${escapeHTML(p.org)})</option>`)
            .join('')
        : '<option value="">No participants registered</option>';

    renderAllocationModalList();
    openModal('allocation-modal');
  }

  function renderAllocationModalList() {
    const batchId = document.getElementById('alloc-batch-select').value;
    const batch = state.batches.find((b) => b.id === batchId);
    const listEl = document.getElementById('alloc-current-list');
    const badgeEl = document.getElementById('alloc-capacity-badge');

    if (!batch) {
      listEl.innerHTML = '<li class="muted-text">No batch selected.</li>';
      badgeEl.textContent = '0 / 0';
      return;
    }

    const enrolled = getEnrolledParticipants(batchId);
    badgeEl.textContent = `${enrolled.length} / ${batch.capacity}`;
    badgeEl.className = `badge ${enrolled.length >= batch.capacity ? 'badge-danger' : 'badge-neutral'}`;

    if (enrolled.length === 0) {
      listEl.innerHTML = '<li class="muted-text">No participants allocated to this batch yet.</li>';
      return;
    }

    listEl.innerHTML = enrolled
      .map(
        (p) => `
        <li>
          <div>
            <strong>${escapeHTML(p.name)}</strong>
            <span class="cell-sub">(${escapeHTML(p.id)} &middot; ${escapeHTML(p.email)})</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="modal-unassign" data-batch-id="${escapeHTML(batchId)}" data-participant-id="${escapeHTML(p.id)}">Remove</button>
        </li>
      `
      )
      .join('');
  }

  function handleAllocationSubmit(e) {
    e.preventDefault();
    setFormError('alloc-form-error', '');

    const batchId = document.getElementById('alloc-batch-select').value;
    const participantId = document.getElementById('alloc-participant-select').value;

    if (!batchId || !participantId) {
      return setFormError('alloc-form-error', 'Please select both a training batch and a participant.');
    }

    const batch = state.batches.find((b) => b.id === batchId);
    const participant = state.participants.find((p) => p.id === participantId);
    if (!batch || !participant) return;

    // Duplicate participant prevention within a batch (ID & email check)
    const enrolled = getEnrolledParticipants(batchId);
    const duplicate = enrolled.some(
      (p) => p.id === participantId || p.email.toLowerCase() === participant.email.toLowerCase()
    );
    if (duplicate) {
      return setFormError(
        'alloc-form-error',
        `${participant.name} (${participant.id}) is already allocated to batch ${batchId}. Duplicate entries within a batch are not allowed.`
      );
    }

    // Capacity validation
    if (enrolled.length >= batch.capacity) {
      return setFormError(
        'alloc-form-error',
        `Batch ${batchId} has reached its maximum capacity of ${batch.capacity} participants.`
      );
    }

    state.allocations.push({ batchId, participantId });
    saveState();
    renderAllocationModalList();
    renderAll();
    showToast(`${participant.name} allocated to ${batchId}.`);
  }

  function unassignParticipant(batchId, participantId) {
    state.allocations = state.allocations.filter(
      (a) => !(a.batchId === batchId && a.participantId === participantId)
    );
    saveState();
    renderAllocationModalList();
    renderAll();
    showToast(`Removed participant ${participantId} from ${batchId}.`);
  }

  /* ------------------------------------------------------------------------
     Attendance Handlers
     ------------------------------------------------------------------------ */
  function saveCurrentAttendance() {
    setFormError('attendance-error', '');
    const batchId = document.getElementById('att-batch-select').value;
    const sessionDate = document.getElementById('att-date-input').value;

    if (!batchId) {
      return setFormError('attendance-error', 'Please select a training batch.');
    }
    if (!sessionDate) {
      return setFormError('attendance-error', 'Please select a valid session date.');
    }

    const enrolled = getEnrolledParticipants(batchId);
    if (enrolled.length === 0) {
      return setFormError('attendance-error', 'Cannot record attendance for a batch with zero enrolled participants.');
    }

    const records = {};
    enrolled.forEach((p) => {
      records[p.id] = draftAttendance[p.id] || 'present';
    });

    const existing = state.attendance.find((s) => s.batchId === batchId && s.date === sessionDate);
    if (existing) {
      existing.records = records;
      showToast(`Updated attendance for ${batchId} on ${formatDate(sessionDate)}.`);
    } else {
      state.attendance.push({
        id: `ATT-${Date.now()}`,
        batchId,
        date: sessionDate,
        records
      });
      showToast(`Saved attendance for ${batchId} on ${formatDate(sessionDate)}.`);
    }

    saveState();
    renderAll();
  }

  function editAttendanceSession(sessionId) {
    const session = state.attendance.find((s) => s.id === sessionId);
    if (!session) return;
    document.getElementById('att-batch-select').value = session.batchId;
    document.getElementById('att-date-input').value = session.date;
    loadAttendanceRoster();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Loaded session ${formatDate(session.date)} for editing.`);
  }

  function deleteAttendanceSession(sessionId) {
    const session = state.attendance.find((s) => s.id === sessionId);
    if (!session) return;
    openConfirm(
      'Delete Attendance Session',
      `Delete recorded attendance for ${session.batchId} on ${formatDate(session.date)}?`,
      () => {
        state.attendance = state.attendance.filter((s) => s.id !== sessionId);
        saveState();
        renderAll();
        showToast('Attendance session deleted.');
      }
    );
  }

  function openBreakdownModal(batchId) {
    const batch = state.batches.find((b) => b.id === batchId);
    if (!batch) return;
    document.getElementById('breakdown-title').textContent = `${batch.id}  ${batch.courseName}`;

    const enrolled = getEnrolledParticipants(batchId);
    const sessions = state.attendance.filter((s) => s.batchId === batchId);
    const tbody = document.getElementById('breakdown-body');

    if (enrolled.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state">No participants allocated to this batch.</div></td></tr>';
    } else {
      tbody.innerHTML = enrolled
        .map((p) => {
          let present = 0;
          let late = 0;
          let absent = 0;
          sessions.forEach((s) => {
            const st = s.records[p.id];
            if (st === 'present') present += 1;
            else if (st === 'late') late += 1;
            else if (st === 'absent') absent += 1;
          });
          const total = present + late + absent;
          const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
          return `
            <tr>
              <td><span class="code-id">${escapeHTML(p.id)}</span></td>
              <td class="cell-primary">${escapeHTML(p.name)}</td>
              <td>${escapeHTML(p.org)}</td>
              <td>${present}</td>
              <td>${late}</td>
              <td>${absent}</td>
              <td><strong>${total > 0 ? `${pct}%` : 'N/A'}</strong></td>
            </tr>
          `;
        })
        .join('');
    }

    openModal('breakdown-modal');
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Dashboard jump links
    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.jump));
    });

    // Mobile sidebar drawer
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    document.getElementById('open-sidebar-btn').addEventListener('click', () => {
      sidebar.classList.add('open');
      backdrop.classList.add('open');
    });
    const closeDrawer = () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    };
    document.getElementById('close-sidebar-btn').addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);

    // Quick & primary modal triggers
    document.getElementById('quick-batch-btn').addEventListener('click', () => openBatchModal());
    document.getElementById('open-batch-modal-btn').addEventListener('click', () => openBatchModal());
    document.getElementById('quick-participant-btn').addEventListener('click', () => openParticipantModal());
    document.getElementById('open-participant-modal-btn').addEventListener('click', () => openParticipantModal());
    document.getElementById('open-allocation-modal-btn').addEventListener('click', () => openAllocationModal());

    // Close modals via buttons or backdrop
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay && overlay.id !== 'confirm-modal') {
          overlay.hidden = true;
        }
      });
    });

    // Confirmation modal
    const closeConfirm = () => {
      pendingConfirmCallback = null;
      closeModal('confirm-modal');
    };
    document.getElementById('confirm-cancel-btn').addEventListener('click', closeConfirm);
    document.getElementById('confirm-close-btn').addEventListener('click', closeConfirm);
    document.getElementById('confirm-ok-btn').addEventListener('click', () => {
      const cb = pendingConfirmCallback;
      closeConfirm();
      if (typeof cb === 'function') cb();
    });

    // Forms
    document.getElementById('batch-form').addEventListener('submit', handleBatchSubmit);
    document.getElementById('participant-form').addEventListener('submit', handleParticipantSubmit);
    document.getElementById('allocation-form').addEventListener('submit', handleAllocationSubmit);
    document.getElementById('alloc-batch-select').addEventListener('change', () => {
      setFormError('alloc-form-error', '');
      renderAllocationModalList();
    });

    // Batch filters & search
    document.querySelectorAll('[data-batch-filter]').forEach((pill) => {
      pill.addEventListener('click', () => {
        batchStatusFilter = pill.dataset.batchFilter;
        document.querySelectorAll('[data-batch-filter]').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        renderBatchesTable();
      });
    });
    document.getElementById('batch-search').addEventListener('input', renderBatchesTable);

    // Participant search & filter
    document.getElementById('participant-search').addEventListener('input', renderParticipantsView);
    document.getElementById('participant-batch-filter').addEventListener('change', renderParticipantsView);

    // Attendance controls
    document.getElementById('att-batch-select').addEventListener('change', loadAttendanceRoster);
    document.getElementById('att-date-input').addEventListener('change', loadAttendanceRoster);
    document.getElementById('mark-all-present-btn').addEventListener('click', () => {
      const batchId = document.getElementById('att-batch-select').value;
      const enrolled = getEnrolledParticipants(batchId);
      enrolled.forEach((p) => {
        draftAttendance[p.id] = 'present';
      });
      renderAttendanceRosterRows(enrolled);
    });
    document.getElementById('save-attendance-btn').addEventListener('click', saveCurrentAttendance);

    // Attendance status pill clicks (delegated)
    document.getElementById('attendance-roster-body').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-att-status]');
      if (!btn) return;
      const group = btn.closest('[data-participant-id]');
      const participantId = group.dataset.participantId;
      const status = btn.dataset.attStatus;
      draftAttendance[participantId] = status;
      const batchId = document.getElementById('att-batch-select').value;
      renderAttendanceRosterRows(getEnrolledParticipants(batchId));
    });

    // Delegated table & modal actions
    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const { action, id, batchId, participantId } = btn.dataset;

      switch (action) {
        case 'edit-batch':
          openBatchModal(id);
          break;
        case 'delete-batch':
          deleteBatch(id);
          break;
        case 'allocate-batch':
          openAllocationModal(id);
          break;
        case 'edit-participant':
          openParticipantModal(id);
          break;
        case 'delete-participant':
          deleteParticipant(id);
          break;
        case 'unassign':
        case 'modal-unassign':
          unassignParticipant(batchId, participantId);
          break;
        case 'edit-session':
          editAttendanceSession(id);
          break;
        case 'delete-session':
          deleteAttendanceSession(id);
          break;
        case 'view-breakdown':
          openBreakdownModal(id);
          break;
        default:
          break;
      }
    });

    // Reset demo data
    document.getElementById('reset-demo-btn').addEventListener('click', () => {
      openConfirm(
        'Reset Demo Data',
        'Replace all current browser-stored records with the default ITTechGenie sample dataset?',
        () => {
          state = buildSeedData();
          saveState();
          renderAll();
          showToast('Demo data restored.');
        }
      );
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    loadState();
    bindEvents();
    renderAll();
  });
})();