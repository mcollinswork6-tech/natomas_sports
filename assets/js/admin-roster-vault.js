// Admin Active Roster, Player Documents Review, Uniform Export, Clover Settings & 3-Tier Document Vault Controller
import {
  auth,
  db,
  storage,
  isAuthorizedStaff,
  onAuthStateChanged,
  collection,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from './firebase-config.js';

import {
  PACKET_SLOTS,
  escapeHtml,
  openPrintableWaiverWindow
} from './packet-templates.js';

document.addEventListener('DOMContentLoaded', () => {
  // Tabs & Views
  const tabBtnRegistrations = document.getElementById('tab-btn-registrations');
  const tabBtnEvaluations = document.getElementById('tab-btn-evaluations');
  const tabBtnRoster = document.getElementById('tab-btn-roster');
  const tabBtnVault = document.getElementById('tab-btn-vault');

  const viewRegistrations = document.getElementById('view-registrations');
  const viewEvaluations = document.getElementById('view-evaluations');
  const viewRoster = document.getElementById('view-roster');
  const viewVault = document.getElementById('view-vault');

  // Tryout Modal Promote Button
  const promoteRosterBtn = document.getElementById('modal-promote-roster-btn');
  const modalDocIdEl = document.getElementById('modal-doc-id');

  // Roster View Elements
  const rosterStatTotal = document.getElementById('roster-stat-total');
  const rosterStatCleared = document.getElementById('roster-stat-cleared');
  const rosterStatPending = document.getElementById('roster-stat-pending');
  const rosterStatPaid = document.getElementById('roster-stat-paid');
  const rosterSearchInput = document.getElementById('roster-search-input');
  const rosterTbody = document.getElementById('roster-tbody');
  const addRosterPlayerBtn = document.getElementById('add-roster-player-btn');
  const exportUniformsCsvBtn = document.getElementById('export-uniforms-csv-btn');
  const openPaymentSettingsBtn = document.getElementById('open-payment-settings-btn');

  // Add Roster Player Modal
  const rosterAddModal = document.getElementById('roster-add-modal');
  const rosterAddForm = document.getElementById('roster-add-form');
  const rosterAddClose = document.getElementById('roster-add-close');

  // Roster Inspector Modal
  const inspectorModal = document.getElementById('roster-inspector-modal');
  const inspectorClose = document.getElementById('roster-inspector-close');
  const inspectorPlayerName = document.getElementById('inspector-player-name');
  const inspectorParentInfo = document.getElementById('inspector-parent-info');
  const inspectorJerseyInput = document.getElementById('inspector-jersey-input');
  const inspectorTeamInput = document.getElementById('inspector-team-input');
  const inspectorPaymentSelect = document.getElementById('inspector-payment-select');
  const inspectorSaveMetaBtn = document.getElementById('inspector-save-meta-btn');
  const inspectorSaveMsg = document.getElementById('inspector-save-msg');
  const inspectorUniformBox = document.getElementById('inspector-uniform-box');
  const inspectorChecklistList = document.getElementById('inspector-checklist-list');
  const inspectorCustomList = document.getElementById('inspector-custom-list');
  const inspectorCoachUploadInput = document.getElementById('inspector-coach-upload-file');
  const inspectorCoachUploadTitle = document.getElementById('inspector-coach-upload-title');
  const inspectorDeletePlayerBtn = document.getElementById('inspector-delete-player-btn');

  // Clover & Payment Settings Modal
  const paymentSettingsModal = document.getElementById('payment-settings-modal');
  const paymentSettingsClose = document.getElementById('payment-settings-close');
  const paymentSettingsForm = document.getElementById('payment-settings-form');
  const cloverUrlInput = document.getElementById('setting-clover-url');
  const showVenmoCheckbox = document.getElementById('setting-show-venmo');
  const venmoHandleInput = document.getElementById('setting-venmo-handle');

  // Vault View Elements
  const vaultUploadForm = document.getElementById('vault-upload-form');
  const vaultDocTitle = document.getElementById('vault-doc-title');
  const vaultDocCategory = document.getElementById('vault-doc-category');
  const vaultDocVisibility = document.getElementById('vault-doc-visibility');
  const vaultDocDesc = document.getElementById('vault-doc-desc');
  const vaultDocFile = document.getElementById('vault-doc-file');
  const vaultFileLabel = document.getElementById('vault-file-label');
  const vaultUploadBtn = document.getElementById('vault-upload-btn');
  const vaultFilterBtns = document.querySelectorAll('.vault-filter-btn');
  const vaultCountLabel = document.getElementById('vault-count-label');
  const vaultDocsList = document.getElementById('vault-docs-list');

  // Preview Modal
  const previewModal = document.getElementById('admin-doc-preview-modal');
  const previewTitle = document.getElementById('admin-preview-title');
  const previewDownload = document.getElementById('admin-preview-download');
  const previewClose = document.getElementById('admin-preview-close');
  const previewBody = document.getElementById('admin-preview-body');

  // State
  let currentAdminUser = null;
  let rosterPlayers = [];
  let rosterEmailsMap = {};
  let unsubRoster = null;
  let unsubRosterEmails = null;
  let unsubVault = null;
  let vaultDocs = [];
  let activeVaultFilter = 'all';
  let inspectedPlayer = null;
  let inspectedDocsMap = {};
  let inspectedCustomDocs = [];

  const inactiveTabClass =
    'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#111317] text-slate-400 hover:text-white border border-slate-800';

  function switchMainTab(target) {
    [viewRegistrations, viewEvaluations, viewRoster, viewVault].forEach((v) => v?.classList.add('hidden'));
    [tabBtnRegistrations, tabBtnEvaluations, tabBtnRoster, tabBtnVault].forEach((b) => {
      if (b) b.className = inactiveTabClass;
    });

    if (target === 'roster') {
      viewRoster?.classList.remove('hidden');
      if (tabBtnRoster) {
        tabBtnRoster.className =
          'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#17243B] text-[#F02AA8] border border-[#F02AA8]/40 shadow-[0_0_12px_rgba(240,42,168,0.2)]';
      }
    } else if (target === 'vault') {
      viewVault?.classList.remove('hidden');
      if (tabBtnVault) {
        tabBtnVault.className =
          'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/40 shadow-[0_0_12px_rgba(103,221,242,0.2)]';
      }
    }
  }

  tabBtnRoster?.addEventListener('click', () => switchMainTab('roster'));
  tabBtnVault?.addEventListener('click', () => switchMainTab('vault'));

  // Auth Listener for Roster & Vault Live Subscriptions
  onAuthStateChanged(auth, async (user) => {
    if (unsubRoster) {
      unsubRoster();
      unsubRoster = null;
    }
    if (unsubRosterEmails) {
      unsubRosterEmails();
      unsubRosterEmails = null;
    }
    if (unsubVault) {
      unsubVault();
      unsubVault = null;
    }

    if (!user || !(await isAuthorizedStaff(user))) {
      currentAdminUser = null;
      return;
    }

    currentAdminUser = user;
    startRosterSubscription();
    startRosterEmailsSubscription();
    startVaultSubscription();
  });

  function formatBytes(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDate(ts) {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  async function ensureRosterEmailWhitelisted(email) {
    const clean = (email || '').toLowerCase().trim();
    if (!clean) return;
    await setDoc(
      doc(db, 'roster_emails', clean),
      {
        email: clean,
        active: true,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }

  // ==========================================
  // 1. PROMOTE TRYOUT ATHLETE TO ACTIVE ROSTER
  // ==========================================
  async function promoteSingleTryoutById(rawId) {
    const regId = String(rawId || '').trim().replace(/^#+/, '');
    if (!regId) throw new Error('Missing tryout registration ID.');

    const regSnap = await getDoc(doc(db, 'tryout_registrations', regId));
    if (!regSnap.exists()) {
      throw new Error(`Could not find tryout registration record (${regId}).`);
    }
    const reg = regSnap.data();
    const normalizedEmail = (reg.email || '').toLowerCase().trim();

    // Check if already promoted by tryoutRegId
    const existingQ = query(collection(db, 'players'), where('tryoutRegId', '==', regId));
    const existingSnap = await getDocs(existingQ);
    if (!existingSnap.empty) {
      return { alreadyExists: true, playerName: reg.playerName, parentEmail: normalizedEmail };
    }

    await addDoc(collection(db, 'players'), {
      playerName: reg.playerName || '',
      dob: reg.dob || '',
      division: reg.division || 'Bad Hops 11U',
      team: reg.division || 'Bad Hops 11U',
      positions: reg.positions || '',
      batsThrows: reg.batsThrows || '',
      parentName: reg.parentName || '',
      parentEmail: normalizedEmail,
      phone: reg.phone || '',
      medicalNotes: reg.notes || '',
      assignedJerseyNumber: '',
      paymentStatus: 'unpaid',
      uniformSubmitted: false,
      docSummary: { completedCount: 0, totalRequired: 5, pendingReviewCount: 0 },
      tryoutRegId: regId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await ensureRosterEmailWhitelisted(normalizedEmail);

    try {
      await updateDoc(doc(db, 'tryout_registrations', regId), { status: 'confirmed' });
    } catch (_) {}

    return { alreadyExists: false, playerName: reg.playerName, parentEmail: normalizedEmail };
  }

  // A) Promote button inside Tryout Player Details Modal
  promoteRosterBtn?.addEventListener('click', async () => {
    const regId = (modalDocIdEl?.textContent || '').trim().replace(/^#+/, '');
    if (!regId) return;

    promoteRosterBtn.disabled = true;
    const origText = promoteRosterBtn.textContent;
    promoteRosterBtn.textContent = 'Promoting...';

    try {
      const res = await promoteSingleTryoutById(regId);
      if (res.alreadyExists) {
        alert(`${res.playerName} is already on the Active Roster! Switching to Active Roster tab.`);
      } else {
        alert(`✓ ${res.playerName} has been promoted to the Active Roster! Parent (${res.parentEmail}) can now sign into portal.html.`);
      }
      document.getElementById('player-modal')?.classList.add('hidden');
      switchMainTab('roster');
    } catch (err) {
      console.error('Failed to promote player:', err);
      alert('Error promoting player: ' + (err.message || 'Check permissions.'));
    } finally {
      promoteRosterBtn.disabled = false;
      promoteRosterBtn.textContent = origText;
    }
  });

  // B) 1-Click "+ Roster" button directly on Tryout Registrations table rows
  document.getElementById('registrations-tbody')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-promote-id]');
    if (!btn) return;
    const regId = btn.getAttribute('data-promote-id');
    btn.disabled = true;
    const prev = btn.textContent;
    btn.textContent = 'Adding...';
    try {
      const res = await promoteSingleTryoutById(regId);
      btn.textContent = '✓ Rostered';
      btn.className = 'px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-xs';
      if (res.alreadyExists) {
        alert(`${res.playerName} is already on the Active Roster.`);
      }
    } catch (err) {
      btn.disabled = false;
      btn.textContent = prev;
      alert('Error adding to roster: ' + (err.message || 'Check permissions.'));
    }
  });

  // C) Bulk "Import from Tryout Roster" Modal inside Active Roster tab
  const importTryoutsBtn = document.getElementById('import-tryouts-btn');
  const tryoutImportModal = document.getElementById('tryout-import-modal');
  const tryoutImportClose = document.getElementById('tryout-import-close');
  const tryoutImportList = document.getElementById('tryout-import-list');
  const tryoutImportSelectAll = document.getElementById('tryout-import-select-all');
  const tryoutImportConfirmBtn = document.getElementById('tryout-import-confirm-btn');

  importTryoutsBtn?.addEventListener('click', async () => {
    tryoutImportModal?.classList.remove('hidden');
    if (tryoutImportSelectAll) tryoutImportSelectAll.checked = false;
    if (tryoutImportList) {
      tryoutImportList.innerHTML = `<div class="text-xs text-slate-400 text-center py-6">Loading tryout registrations...</div>`;
    }

    try {
      const snap = await getDocs(collection(db, 'tryout_registrations'));
      const regs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.playerName || '').localeCompare(b.playerName || ''));

      const promotedIds = new Set(rosterPlayers.map((p) => p.tryoutRegId).filter(Boolean));
      const promotedKeys = new Set(
        rosterPlayers.map((p) => `${(p.playerName || '').toLowerCase()}|${(p.parentEmail || '').toLowerCase()}`)
      );

      if (regs.length === 0) {
        tryoutImportList.innerHTML = `<div class="text-xs text-slate-400 text-center py-6">No tryout registrations found.</div>`;
        return;
      }

      tryoutImportList.innerHTML = regs
        .map((r) => {
          const key = `${(r.playerName || '').toLowerCase()}|${(r.email || '').toLowerCase().trim()}`;
          const alreadyOnRoster = promotedIds.has(r.id) || promotedKeys.has(key);
          return `
            <label class="flex items-center justify-between p-3.5 rounded-2xl border ${
              alreadyOnRoster
                ? 'bg-[#0b0c0e] border-slate-800/60 opacity-60'
                : 'bg-[#151821] border-slate-800 hover:border-[#67DDF2]/50 cursor-pointer'
            }">
              <div class="flex items-center space-x-3">
                <input type="checkbox" class="tryout-import-check rounded text-[#B7F52A]" value="${escapeHtml(r.id)}" ${
                  alreadyOnRoster ? 'disabled' : ''
                }>
                <div>
                  <div class="font-bold text-white text-xs">${escapeHtml(r.playerName || 'Player')} <span class="text-slate-400 font-normal">• DOB: ${escapeHtml(r.dob || '—')}</span></div>
                  <div class="text-[11px] text-slate-400">Parent: ${escapeHtml(r.parentName || '—')} • <span class="text-[#67DDF2]">${escapeHtml(r.email || '')}</span></div>
                </div>
              </div>
              ${
                alreadyOnRoster
                  ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Already on Roster ✓</span>`
                  : `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#17243B] text-slate-300">${escapeHtml(r.division || '11U')}</span>`
              }
            </label>
          `;
        })
        .join('');
    } catch (err) {
      tryoutImportList.innerHTML = `<div class="text-xs text-red-400 text-center py-6">Could not load tryout registrations: ${escapeHtml(err.message)}</div>`;
    }
  });

  tryoutImportClose?.addEventListener('click', () => tryoutImportModal?.classList.add('hidden'));

  tryoutImportSelectAll?.addEventListener('change', () => {
    tryoutImportList?.querySelectorAll('.tryout-import-check:not(:disabled)').forEach((cb) => {
      cb.checked = tryoutImportSelectAll.checked;
    });
  });

  tryoutImportConfirmBtn?.addEventListener('click', async () => {
    const selected = Array.from(tryoutImportList?.querySelectorAll('.tryout-import-check:checked') || []).map(
      (cb) => cb.value
    );
    if (selected.length === 0) {
      alert('Select at least one player to add to the Active Roster.');
      return;
    }

    tryoutImportConfirmBtn.disabled = true;
    const orig = tryoutImportConfirmBtn.textContent;
    tryoutImportConfirmBtn.textContent = `Importing ${selected.length} player(s)...`;

    let added = 0;
    try {
      for (const id of selected) {
        const res = await promoteSingleTryoutById(id);
        if (!res.alreadyExists) added += 1;
      }
      tryoutImportModal?.classList.add('hidden');
      alert(`✓ Added ${added} player(s) to the Active Roster!`);
    } catch (err) {
      alert('Import error: ' + (err.message || 'Check permissions.'));
    } finally {
      tryoutImportConfirmBtn.disabled = false;
      tryoutImportConfirmBtn.textContent = orig;
    }
  });

  // ==========================================
  // 2. ACTIVE ROSTER SUBSCRIPTION & TABLE
  // ==========================================
  function startRosterEmailsSubscription() {
    unsubRosterEmails = onSnapshot(
      collection(db, 'roster_emails'),
      (snap) => {
        rosterEmailsMap = {};
        snap.docs.forEach((d) => {
          rosterEmailsMap[d.id.toLowerCase()] = d.data();
        });
        renderRosterMetricsAndTable();
      },
      (err) => {
        console.warn('Roster emails snapshot error:', err);
      }
    );
  }

  function startRosterSubscription() {
    unsubRoster = onSnapshot(
      collection(db, 'players'),
      (snap) => {
        rosterPlayers = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.playerName || '').localeCompare(b.playerName || ''));
        renderRosterMetricsAndTable();
      },
      (err) => {
        console.warn('Roster snapshot error:', err);
      }
    );
  }

  function renderRosterMetricsAndTable() {
    const total = rosterPlayers.length;
    let cleared = 0;
    let pending = 0;
    let paid = 0;

    rosterPlayers.forEach((p) => {
      const ds = p.docSummary || {};
      if ((ds.completedCount || 0) >= (ds.totalRequired || 5) && (ds.pendingReviewCount || 0) === 0) {
        cleared += 1;
      }
      pending += Number(ds.pendingReviewCount || 0);
      if (['paid_clover', 'paid_venmo', 'paid'].includes(p.paymentStatus)) {
        paid += 1;
      }
    });

    if (rosterStatTotal) rosterStatTotal.textContent = String(total);
    if (rosterStatCleared) rosterStatCleared.textContent = String(cleared);
    if (rosterStatPending) rosterStatPending.textContent = String(pending);
    if (rosterStatPaid) rosterStatPaid.textContent = String(paid);

    const term = (rosterSearchInput?.value || '').trim().toLowerCase();
    const filtered = rosterPlayers.filter((p) => {
      if (!term) return true;
      const hay = `${p.playerName || ''} ${p.parentName || ''} ${p.parentEmail || ''} ${p.assignedJerseyNumber || ''}`.toLowerCase();
      return hay.includes(term);
    });

    if (!rosterTbody) return;
    if (filtered.length === 0) {
      rosterTbody.innerHTML = `
        <tr>
          <td colspan="7" class="p-10 text-center text-slate-400">
            No rostered players yet. Click <strong>"+ Add Player to Roster"</strong> above or open any Tryout Registration and click <strong>"🛡️ Promote to Roster"</strong>.
          </td>
        </tr>
      `;
      return;
    }

    rosterTbody.innerHTML = filtered
      .map((p) => {
        const ds = p.docSummary || {};
        const done = ds.completedCount || 0;
        const reqTotal = ds.totalRequired || 5;
        const pend = ds.pendingReviewCount || 0;

        const docBadge =
          pend > 0
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">${pend} Needs Review</span>`
            : done >= reqTotal
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Cleared ✓</span>`
            : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-300">${done}/${reqTotal} Done</span>`;

        const uni = p.uniformOrder || {};
        const uniCell = p.uniformSubmitted
          ? `<div class="text-white font-bold">${escapeHtml(uni.jerseySize || '')} • #${escapeHtml(uni.firstChoiceNumber || '?')}/#${escapeHtml(uni.secondChoiceNumber || '?')}</div>
             <div class="text-[11px] text-slate-400">"${escapeHtml(uni.jerseyLastName || '')}" • Hat ${escapeHtml(uni.hatInches || '')}</div>`
          : `<span class="text-slate-500 italic">Pending</span>`;

        let payBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">Unpaid</span>`;
        if (p.paymentStatus === 'paid_clover') {
          payBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Clover ✓</span>`;
        } else if (p.paymentStatus === 'paid_venmo') {
          payBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Venmo ✓</span>`;
        } else if (p.paymentStatus === 'payment_plan') {
          payBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-[#67DDF2]/15 text-[#67DDF2] border border-[#67DDF2]/30">Plan</span>`;
        }

        return `
          <tr class="group hover:bg-[#151821] transition-colors">
            <td class="p-4 pl-6 font-heading font-black text-sm text-[#67DDF2]">
              ${p.assignedJerseyNumber ? `#${escapeHtml(p.assignedJerseyNumber)}` : '<span class="text-slate-600">TBD</span>'}
            </td>
            <td class="p-4">
              <div class="font-bold text-white text-sm">${escapeHtml(p.playerName)}</div>
              <div class="text-[11px] text-slate-400">${escapeHtml(p.team || p.division || 'Bad Hops 11U')} • DOB: ${escapeHtml(p.dob || '—')}</div>
            </td>
            <td class="p-4">
              <div class="font-semibold text-slate-200">${escapeHtml(p.parentName || '—')}</div>
              <div class="text-[11px] text-[#67DDF2]">${escapeHtml(p.parentEmail || '')}</div>
              ${
                p.parentEmail
                  ? rosterEmailsMap[(p.parentEmail || '').toLowerCase()]?.coachApproved
                    ? `<span class="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">✓ Login Approved</span>`
                    : `<button type="button" data-approve-parent-login="${escapeHtml((p.parentEmail || '').toLowerCase())}"
                        class="mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-[#17243B] hover:bg-[#213354] text-[#B7F52A] border border-[#B7F52A]/40 transition-colors"
                        title="Bypass email inbox link if parent has not received Yahoo/ISP verification email">
                        ✓ Approve Parent Login
                      </button>`
                  : ''
              }
            </td>
            <td class="p-4">${docBadge}</td>
            <td class="p-4">${uniCell}</td>
            <td class="p-4">${payBadge}</td>
            <td class="p-4 pr-6 text-right whitespace-nowrap sticky right-0 bg-[#111317] group-hover:bg-[#151821] border-l border-slate-800/80 z-10">
              <button type="button" data-inspect-player="${escapeHtml(p.id)}"
                class="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-[#67DDF2]/40 text-[#67DDF2] font-black uppercase text-[11px] tracking-wider">
                Docs &amp; Manage
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  rosterSearchInput?.addEventListener('input', renderRosterMetricsAndTable);

  // Add Roster Player Manually
  addRosterPlayerBtn?.addEventListener('click', () => {
    rosterAddForm?.reset();
    rosterAddModal?.classList.remove('hidden');
  });

  rosterAddClose?.addEventListener('click', () => rosterAddModal?.classList.add('hidden'));

  rosterAddForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const playerName = document.getElementById('add-p-name')?.value.trim();
    const dob = document.getElementById('add-p-dob')?.value.trim();
    const team = document.getElementById('add-p-team')?.value.trim() || 'Bad Hops 11U';
    const parentName = document.getElementById('add-p-parent')?.value.trim();
    const parentEmail = (document.getElementById('add-p-email')?.value || '').toLowerCase().trim();
    const phone = document.getElementById('add-p-phone')?.value.trim();

    if (!playerName || !parentEmail) return;

    try {
      await addDoc(collection(db, 'players'), {
        playerName,
        dob,
        division: team,
        team,
        parentName,
        parentEmail,
        phone,
        assignedJerseyNumber: '',
        paymentStatus: 'unpaid',
        uniformSubmitted: false,
        docSummary: { completedCount: 0, totalRequired: 5, pendingReviewCount: 0 },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await ensureRosterEmailWhitelisted(parentEmail);
      rosterAddModal?.classList.add('hidden');
    } catch (err) {
      alert('Failed to add player: ' + err.message);
    }
  });

  // Export Uniform Orders CSV
  exportUniformsCsvBtn?.addEventListener('click', () => {
    if (rosterPlayers.length === 0) {
      alert('No rostered players to export yet.');
      return;
    }
    const headers = [
      'Player Name',
      'Parent Name',
      'Parent Email',
      'Assigned Jersey #',
      'Uniform Submitted',
      'Jersey Size',
      'Hat Circumference (in)',
      'Jersey Last Name',
      '1st Choice #',
      '2nd Choice #',
      'Black Pants ($27)',
      'Black Pants Size',
      'White Pants ($27)',
      'White Pants Size',
      'No Pants Order',
      'Reg Fee Status'
    ];

    const esc = (v) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = rosterPlayers.map((p) => {
      const u = p.uniformOrder || {};
      return [
        p.playerName,
        p.parentName,
        p.parentEmail,
        p.assignedJerseyNumber || '',
        p.uniformSubmitted ? 'Yes' : 'No',
        u.jerseySize || '',
        u.hatInches || '',
        u.jerseyLastName || '',
        u.firstChoiceNumber || '',
        u.secondChoiceNumber || '',
        u.blackPants ? 'Yes' : 'No',
        u.blackPantsSize || '',
        u.whitePants ? 'Yes' : 'No',
        u.whitePantsSize || '',
        u.noPantsOrder ? 'Yes' : 'No',
        p.paymentStatus || 'unpaid'
      ]
        .map(esc)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bad_Hops_Uniform_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // ==========================================
  // 3. ROSTER PLAYER INSPECTOR & DOC VERIFICATION
  // ==========================================
  rosterTbody?.addEventListener('click', async (e) => {
    const approveBtn = e.target.closest('[data-approve-parent-login]');
    if (approveBtn) {
      const targetEmail = (approveBtn.getAttribute('data-approve-parent-login') || '').toLowerCase().trim();
      if (!targetEmail) return;
      approveBtn.disabled = true;
      approveBtn.textContent = 'Approving...';
      try {
        await setDoc(
          doc(db, 'roster_emails', targetEmail),
          {
            email: targetEmail,
            active: true,
            coachApproved: true,
            approvedBy: currentAdminUser?.email || '',
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      } catch (err) {
        approveBtn.disabled = false;
        approveBtn.textContent = '✓ Approve Parent Login';
        alert('Could not approve login: ' + err.message);
      }
      return;
    }

    const btn = e.target.closest('[data-inspect-player]');
    if (!btn) return;
    await openPlayerInspector(btn.getAttribute('data-inspect-player'));
  });

  async function openPlayerInspector(playerId) {
    inspectedPlayer = rosterPlayers.find((p) => p.id === playerId);
    if (!inspectedPlayer) return;

    inspectorPlayerName.textContent = inspectedPlayer.playerName || 'Player';
    inspectorParentInfo.textContent = `${inspectedPlayer.parentName || ''} • ${inspectedPlayer.parentEmail || ''} • ${inspectedPlayer.phone || ''}`;
    inspectorJerseyInput.value = inspectedPlayer.assignedJerseyNumber || '';
    inspectorTeamInput.value = inspectedPlayer.team || inspectedPlayer.division || 'Bad Hops 11U';
    inspectorPaymentSelect.value = inspectedPlayer.paymentStatus || 'unpaid';
    inspectorSaveMsg.textContent = '';

    const u = inspectedPlayer.uniformOrder || {};
    if (inspectedPlayer.uniformSubmitted) {
      inspectorUniformBox.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div><span class="text-slate-500 block text-[10px] uppercase">Jersey Size</span><strong class="text-white">${escapeHtml(u.jerseySize)}</strong></div>
          <div><span class="text-slate-500 block text-[10px] uppercase">Hat Size</span><strong class="text-white">${escapeHtml(u.hatInches)}</strong></div>
          <div><span class="text-slate-500 block text-[10px] uppercase">Back Name</span><strong class="text-[#B7F52A]">${escapeHtml(u.jerseyLastName)}</strong></div>
          <div><span class="text-slate-500 block text-[10px] uppercase">Choices</span><strong class="text-[#67DDF2]">#${escapeHtml(u.firstChoiceNumber)} / #${escapeHtml(u.secondChoiceNumber)}</strong></div>
          <div class="col-span-full text-slate-300 pt-1">
            <strong>Pants ($27/pair):</strong>
            ${
              u.noPantsOrder
                ? 'No pants ordered (buying separately)'
                : [
                    u.blackPants ? `Black (${escapeHtml(u.blackPantsSize || 'size unspecified')})` : '',
                    u.whitePants ? `White (${escapeHtml(u.whitePantsSize || 'size unspecified')})` : ''
                  ]
                    .filter(Boolean)
                    .join(' + ') || 'None selected'
            }
          </div>
        </div>
      `;
    } else {
      inspectorUniformBox.innerHTML = `<p class="text-xs text-slate-400 italic">Family has not submitted the Uniform Order Form yet.</p>`;
    }

    inspectorModal.classList.remove('hidden');
    await loadInspectedPlayerDocs();
  }

  async function loadInspectedPlayerDocs() {
    if (!inspectedPlayer) return;
    inspectedDocsMap = {};
    inspectedCustomDocs = [];

    const snap = await getDocs(collection(db, 'players', inspectedPlayer.id, 'documents'));
    snap.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() };
      if (data.category === 'custom') {
        inspectedCustomDocs.push(data);
      } else {
        inspectedDocsMap[data.slotKey || d.id] = data;
      }
    });

    renderInspectorDocs();
  }

  function renderInspectorDocs() {
    inspectorChecklistList.innerHTML = PACKET_SLOTS.map((slot) => {
      const docEntry = inspectedDocsMap[slot.key];
      const st = docEntry?.status || 'missing';

      let badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-400">Missing</span>`;
      if (st === 'completed' || st === 'verified') {
        badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${st === 'verified' ? 'Verified ✓' : 'Signed ✓'}</span>`;
      } else if (st === 'pending_review') {
        badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">Pending Review</span>`;
      } else if (st === 'needs_reupload') {
        badge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-500/15 text-red-300 border border-red-500/30">Re-upload Requested</span>`;
      }

      let controls = '';
      if (docEntry?.storagePath) {
        controls = `
          <div class="flex items-center gap-2 flex-wrap">
            <button type="button" data-admin-preview-slot="${slot.key}"
              class="px-3 py-1.5 rounded-lg bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/30 text-[11px] font-black uppercase">
              Preview File
            </button>
            <button type="button" data-admin-verify-slot="${slot.key}"
              class="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#111317] text-[11px] font-black uppercase">
              Verify ✓
            </button>
            <button type="button" data-admin-reject-slot="${slot.key}"
              class="px-3 py-1.5 rounded-lg bg-red-950 text-red-200 border border-red-500/40 text-[11px] font-bold uppercase">
              Request Re-upload
            </button>
          </div>
        `;
      } else if (docEntry?.category === 'esign') {
        const extra =
          slot.key === 'code_of_conduct'
            ? `<span class="text-[11px] text-slate-400">Photo Perm: <strong class="text-white">${docEntry.fields?.photoPermission === 'decline' ? 'DECLINED' : 'YES'}</strong></span>`
            : '';
        controls = `
          <div class="flex items-center gap-2 flex-wrap">
            ${extra}
            <button type="button" data-admin-print-esign="${slot.key}"
              class="px-3 py-1.5 rounded-lg bg-[#B7F52A] text-[#111317] text-[11px] font-black uppercase">
              View / Print PDF
            </button>
          </div>
        `;
      } else {
        controls = `
          <div class="flex items-center gap-2 flex-wrap">
            <label class="px-2.5 py-1.5 rounded-lg bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] border border-[#67DDF2]/30 text-[11px] font-bold uppercase cursor-pointer">
              + Add PDF/Photo
              <input type="file" data-admin-upload-slot="${slot.key}" accept=".pdf,image/*" class="hidden">
            </label>
            <button type="button" data-admin-paper-slot="${slot.key}"
              class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold uppercase">
              Paper On File ✓
            </button>
          </div>
        `;
      }

      return `
        <div class="p-3.5 rounded-2xl bg-[#151821] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-bold text-white text-xs">${escapeHtml(slot.title)}</span>
              ${badge}
            </div>
            ${docEntry?.coachNote ? `<p class="text-[11px] text-amber-300 mt-1">Note: ${escapeHtml(docEntry.coachNote)}</p>` : ''}
          </div>
          ${controls}
        </div>
      `;
    }).join('');

    if (inspectedCustomDocs.length === 0) {
      inspectorCustomList.innerHTML = `<p class="text-xs text-slate-500 italic">No custom files in this player's folder yet.</p>`;
    } else {
      inspectorCustomList.innerHTML = inspectedCustomDocs
        .map(
          (c) => `
          <div class="p-3 rounded-xl bg-[#151821] border border-slate-800 flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-white truncate">${escapeHtml(c.title || c.fileName)}</span>
            <div class="flex items-center gap-2 flex-shrink-0">
              <button type="button" data-admin-custom-prev="${escapeHtml(c.id)}"
                class="px-3 py-1 rounded-lg bg-[#17243B] text-[#67DDF2] font-bold uppercase text-[11px]">View</button>
              <button type="button" data-admin-custom-del="${escapeHtml(c.id)}"
                class="px-2.5 py-1 rounded-lg bg-red-950 text-red-300 font-bold uppercase text-[11px]">Del</button>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  async function recomputeAndSaveInspectedSummary() {
    if (!inspectedPlayer) return;
    const reqSlots = PACKET_SLOTS.filter((s) => s.required);
    let completedCount = 0;
    let pendingReviewCount = 0;
    const statuses = {};

    PACKET_SLOTS.forEach((s) => {
      const st = inspectedDocsMap[s.key]?.status || 'missing';
      statuses[s.key] = st;
      if (s.required && ['completed', 'verified', 'pending_review'].includes(st)) completedCount += 1;
      if (st === 'pending_review') pendingReviewCount += 1;
    });

    await updateDoc(doc(db, 'players', inspectedPlayer.id), {
      docSummary: {
        ...statuses,
        completedCount,
        totalRequired: reqSlots.length,
        pendingReviewCount
      },
      updatedAt: serverTimestamp()
    });
  }

  inspectorChecklistList?.addEventListener('click', async (e) => {
    const printBtn = e.target.closest('[data-admin-print-esign]');
    const prevBtn = e.target.closest('[data-admin-preview-slot]');
    const verifyBtn = e.target.closest('[data-admin-verify-slot]');
    const rejectBtn = e.target.closest('[data-admin-reject-slot]');
    const paperBtn = e.target.closest('[data-admin-paper-slot]');

    if (printBtn) {
      const key = printBtn.getAttribute('data-admin-print-esign');
      const d = inspectedDocsMap[key];
      if (d) openPrintableWaiverWindow(key, inspectedPlayer, d);
    }

    if (prevBtn) {
      const key = prevBtn.getAttribute('data-admin-preview-slot');
      const d = inspectedDocsMap[key];
      if (!d?.storagePath) return;
      const url = await getDownloadURL(ref(storage, d.storagePath));
      openAdminPreview(d.fileName || key, url, d.mimeType || d.fileName);
    }

    if (verifyBtn) {
      const key = verifyBtn.getAttribute('data-admin-verify-slot');
      await updateDoc(doc(db, 'players', inspectedPlayer.id, 'documents', key), {
        status: 'verified',
        coachNote: '',
        reviewedBy: currentAdminUser?.email || '',
        updatedAt: serverTimestamp()
      });
      inspectedDocsMap[key].status = 'verified';
      inspectedDocsMap[key].coachNote = '';
      await recomputeAndSaveInspectedSummary();
      renderInspectorDocs();
    }

    if (paperBtn) {
      const key = paperBtn.getAttribute('data-admin-paper-slot');
      const payload = {
        slotKey: key,
        category: 'paper_on_file',
        status: 'verified',
        coachNote: 'Signed paper copy received & verified by coaching staff.',
        reviewedBy: currentAdminUser?.email || '',
        updatedAt: serverTimestamp()
      };
      await setDoc(doc(db, 'players', inspectedPlayer.id, 'documents', key), payload);
      inspectedDocsMap[key] = { id: key, ...payload };
      await recomputeAndSaveInspectedSummary();
      renderInspectorDocs();
    }

    if (rejectBtn) {
      const key = rejectBtn.getAttribute('data-admin-reject-slot');
      const note = prompt('Enter a brief note for the parent explaining what needs to be re-uploaded (e.g. "Image is blurry, please upload full page"):');
      if (note === null) return;
      await updateDoc(doc(db, 'players', inspectedPlayer.id, 'documents', key), {
        status: 'needs_reupload',
        coachNote: note.trim() || 'Please upload a clearer copy.',
        reviewedBy: currentAdminUser?.email || '',
        updatedAt: serverTimestamp()
      });
      inspectedDocsMap[key].status = 'needs_reupload';
      inspectedDocsMap[key].coachNote = note.trim() || 'Please upload a clearer copy.';
      await recomputeAndSaveInspectedSummary();
      renderInspectorDocs();
    }
  });

  inspectorChecklistList?.addEventListener('change', async (e) => {
    const fileInput = e.target.closest('input[data-admin-upload-slot]');
    const file = fileInput?.files?.[0];
    if (!file || !inspectedPlayer) return;
    const key = fileInput.getAttribute('data-admin-upload-slot');
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `player_documents/${inspectedPlayer.id}/${key}_${Date.now()}_${safeName}`;
      await uploadBytes(ref(storage, storagePath), file, { contentType: file.type });
      const payload = {
        slotKey: key,
        category: 'checklist_upload',
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        storagePath,
        status: 'verified',
        coachNote: '',
        reviewedBy: currentAdminUser?.email || '',
        updatedAt: serverTimestamp()
      };
      await setDoc(doc(db, 'players', inspectedPlayer.id, 'documents', key), payload);
      inspectedDocsMap[key] = { id: key, ...payload };
      await recomputeAndSaveInspectedSummary();
      renderInspectorDocs();
    } catch (err) {
      alert('Upload failed: ' + err.message);
    }
  });

  inspectorSaveMetaBtn?.addEventListener('click', async () => {
    if (!inspectedPlayer) return;
    await updateDoc(doc(db, 'players', inspectedPlayer.id), {
      assignedJerseyNumber: inspectorJerseyInput.value.trim(),
      team: inspectorTeamInput.value.trim() || 'Bad Hops 11U',
      paymentStatus: inspectorPaymentSelect.value,
      updatedAt: serverTimestamp()
    });
    inspectorSaveMsg.textContent = '✓ Saved!';
    setTimeout(() => {
      inspectorSaveMsg.textContent = '';
    }, 2500);
  });

  inspectorCoachUploadInput?.addEventListener('change', async () => {
    const file = inspectorCoachUploadInput.files?.[0];
    if (!file || !inspectedPlayer) return;
    const title = inspectorCoachUploadTitle?.value.trim() || file.name;
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `player_documents/${inspectedPlayer.id}/coach_${Date.now()}_${safeName}`;
      await uploadBytes(ref(storage, storagePath), file, { contentType: file.type });
      await addDoc(collection(db, 'players', inspectedPlayer.id, 'documents'), {
        category: 'custom',
        title,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        storagePath,
        status: 'saved',
        uploadedByEmail: currentAdminUser?.email || 'Coach',
        updatedAt: serverTimestamp()
      });
      if (inspectorCoachUploadTitle) inspectorCoachUploadTitle.value = '';
      inspectorCoachUploadInput.value = '';
      await loadInspectedPlayerDocs();
    } catch (err) {
      alert('Upload failed: ' + err.message);
    }
  });

  inspectorCustomList?.addEventListener('click', async (e) => {
    const prevBtn = e.target.closest('[data-admin-custom-prev]');
    const delBtn = e.target.closest('[data-admin-custom-del]');
    if (prevBtn) {
      const item = inspectedCustomDocs.find((d) => d.id === prevBtn.getAttribute('data-admin-custom-prev'));
      if (!item) return;
      const url = await getDownloadURL(ref(storage, item.storagePath));
      openAdminPreview(item.title || item.fileName, url, item.mimeType || item.fileName);
    }
    if (delBtn) {
      const item = inspectedCustomDocs.find((d) => d.id === delBtn.getAttribute('data-admin-custom-del'));
      if (!item || !confirm(`Delete "${item.title || item.fileName}"?`)) return;
      if (item.storagePath) {
        try {
          await deleteObject(ref(storage, item.storagePath));
        } catch (_) {}
      }
      await deleteDoc(doc(db, 'players', inspectedPlayer.id, 'documents', item.id));
      await loadInspectedPlayerDocs();
    }
  });

  inspectorDeletePlayerBtn?.addEventListener('click', async () => {
    if (!inspectedPlayer) return;
    if (!confirm(`Remove ${inspectedPlayer.playerName} from the Active Roster?`)) return;
    await deleteDoc(doc(db, 'players', inspectedPlayer.id));
    inspectorModal.classList.add('hidden');
  });

  inspectorClose?.addEventListener('click', () => inspectorModal.classList.add('hidden'));

  // ==========================================
  // 4. CLOVER & PAYMENT LINK SETTINGS
  // ==========================================
  openPaymentSettingsBtn?.addEventListener('click', async () => {
    try {
      const snap = await getDoc(doc(db, 'portal_settings', 'payment'));
      const data = snap.exists() ? snap.data() : {};
      cloverUrlInput.value = data.cloverPaymentUrl || '';
      showVenmoCheckbox.checked = data.showVenmo !== false;
      venmoHandleInput.value = data.venmoHandle || '@Natomas_Sports';
    } catch (_) {}
    paymentSettingsModal.classList.remove('hidden');
  });

  paymentSettingsClose?.addEventListener('click', () => paymentSettingsModal.classList.add('hidden'));

  paymentSettingsForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await setDoc(
        doc(db, 'portal_settings', 'payment'),
        {
          cloverPaymentUrl: cloverUrlInput.value.trim(),
          showVenmo: showVenmoCheckbox.checked,
          venmoHandle: venmoHandleInput.value.trim() || '@Natomas_Sports',
          updatedBy: currentAdminUser?.email || '',
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      paymentSettingsModal.classList.add('hidden');
      alert('✓ Clover & Payment settings updated! Families will see the updated checkout options immediately in portal.html.');
    } catch (err) {
      alert('Could not save payment settings: ' + err.message);
    }
  });

  // ==========================================
  // 5. 3-TIER ORGANIZATION DOCUMENT VAULT
  // ==========================================
  vaultDocFile?.addEventListener('change', () => {
    const f = vaultDocFile.files?.[0];
    vaultFileLabel.textContent = f ? f.name : 'Choose PDF/Img';
  });

  function startVaultSubscription() {
    unsubVault = onSnapshot(
      collection(db, 'org_documents'),
      (snap) => {
        vaultDocs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
        renderVaultDocs();
      },
      (err) => {
        console.warn('Vault snapshot error:', err);
      }
    );
  }

  vaultUploadForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = vaultDocFile?.files?.[0];
    if (!file) {
      alert('Please choose a PDF or image file to upload.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      alert('File exceeds 15 MB limit.');
      return;
    }

    const visibility = vaultDocVisibility.value; // 'public' | 'roster' | 'staff'
    vaultUploadBtn.disabled = true;
    vaultUploadBtn.textContent = 'Uploading...';

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `org_documents/${visibility}/${Date.now()}_${safeName}`;
      await uploadBytes(ref(storage, storagePath), file, { contentType: file.type });

      let downloadUrl = '';
      if (visibility === 'public') {
        downloadUrl = await getDownloadURL(ref(storage, storagePath));
      }

      await addDoc(collection(db, 'org_documents'), {
        title: vaultDocTitle.value.trim(),
        category: vaultDocCategory.value,
        visibility,
        description: vaultDocDesc.value.trim(),
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        storagePath,
        downloadUrl,
        uploadedBy: currentAdminUser?.email || '',
        createdAt: serverTimestamp()
      });

      vaultUploadForm.reset();
      vaultFileLabel.textContent = 'Choose PDF/Img';
    } catch (err) {
      console.error('Vault upload error:', err);
      alert('Upload failed. Ensure Firebase Storage is initialized in Firebase Console: ' + err.message);
    } finally {
      vaultUploadBtn.disabled = false;
      vaultUploadBtn.textContent = 'Upload to Vault';
    }
  });

  vaultFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeVaultFilter = btn.getAttribute('data-vault-filter') || 'all';
      vaultFilterBtns.forEach((b) => {
        b.className =
          b === btn
            ? 'vault-filter-btn px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-[#67DDF2] text-[#111317]'
            : 'vault-filter-btn px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-[#17243B] text-slate-300 border border-slate-700';
      });
      renderVaultDocs();
    });
  });

  function renderVaultDocs() {
    const filtered = vaultDocs.filter((d) => activeVaultFilter === 'all' || d.visibility === activeVaultFilter);
    if (vaultCountLabel) vaultCountLabel.textContent = `${filtered.length} document${filtered.length === 1 ? '' : 's'}`;

    if (!vaultDocsList) return;
    if (filtered.length === 0) {
      vaultDocsList.innerHTML = `
        <div class="col-span-full p-8 rounded-2xl bg-[#151821] border border-slate-800 text-center text-xs text-slate-400">
          No documents in this tier yet. Upload your Registration Packet, What Happens Next PDF, Insurance COI, or Field Permits above!
        </div>
      `;
      return;
    }

    vaultDocsList.innerHTML = filtered
      .map((item) => {
        let visBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">🌐 Public</span>`;
        if (item.visibility === 'roster') {
          visBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#B7F52A]/15 text-[#B7F52A] border border-[#B7F52A]/30">🔒 Roster Only</span>`;
        } else if (item.visibility === 'staff') {
          visBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#F02AA8]/15 text-[#F02AA8] border border-[#F02AA8]/30">🛡️ Staff Only</span>`;
        }

        return `
          <div class="p-5 rounded-2xl bg-[#151821] border border-slate-800 flex flex-col justify-between space-y-4">
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#67DDF2] truncate">${escapeHtml(item.category)}</span>
                ${visBadge}
              </div>
              <h4 class="font-heading text-sm font-black text-white">${escapeHtml(item.title || item.fileName)}</h4>
              ${item.description ? `<p class="text-[11px] text-slate-400 leading-relaxed">${escapeHtml(item.description)}</p>` : ''}
              <p class="text-[10px] text-slate-500">${escapeHtml(item.fileName)} • ${escapeHtml(formatBytes(item.fileSize))} • ${escapeHtml(formatDate(item.createdAt))}</p>
            </div>
            <div class="flex items-center gap-2 pt-3 border-t border-slate-800">
              <button type="button" data-vault-preview="${escapeHtml(item.id)}"
                class="flex-1 py-2 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] text-[11px] font-black uppercase">
                Preview / Open
              </button>
              <button type="button" data-vault-delete="${escapeHtml(item.id)}"
                class="py-2 px-3 rounded-xl bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-500/30 text-[11px] font-bold uppercase">
                Delete
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  vaultDocsList?.addEventListener('click', async (e) => {
    const prevBtn = e.target.closest('[data-vault-preview]');
    const delBtn = e.target.closest('[data-vault-delete]');

    if (prevBtn) {
      const item = vaultDocs.find((d) => d.id === prevBtn.getAttribute('data-vault-preview'));
      if (!item) return;
      try {
        const url = await getDownloadURL(ref(storage, item.storagePath));
        openAdminPreview(item.title || item.fileName, url, item.mimeType || item.fileName);
      } catch (err) {
        alert('Could not load file: ' + err.message);
      }
    }

    if (delBtn) {
      const item = vaultDocs.find((d) => d.id === delBtn.getAttribute('data-vault-delete'));
      if (!item || !confirm(`Permanently delete "${item.title || item.fileName}" from the vault?`)) return;
      try {
        if (item.storagePath) {
          try {
            await deleteObject(ref(storage, item.storagePath));
          } catch (_) {}
        }
        await deleteDoc(doc(db, 'org_documents', item.id));
      } catch (err) {
        alert('Failed to delete: ' + err.message);
      }
    }
  });

  function openAdminPreview(title, url, typeOrName = '') {
    previewTitle.textContent = title || 'Preview';
    previewDownload.href = url;
    const isPdf = String(typeOrName).toLowerCase().includes('pdf');
    previewBody.innerHTML = isPdf
      ? `<iframe src="${escapeHtml(url)}" class="w-full h-full border-0" title="PDF Preview"></iframe>`
      : `<img src="${escapeHtml(url)}" alt="${escapeHtml(title)}" class="max-w-full max-h-full object-contain p-4">`;
    previewModal.classList.remove('hidden');
  }

  previewClose?.addEventListener('click', () => {
    previewModal.classList.add('hidden');
    previewBody.innerHTML = '';
  });
});
