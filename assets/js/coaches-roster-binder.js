// Coaches & Field Portal Controller — Team Roster, Dugout Emergency Cards, Team Scheduler & Field Binder
import {
  auth,
  db,
  storage,
  getStaffProfile,
  onAuthStateChanged,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  ref,
  getDownloadURL
} from './firebase-config.js';

import { escapeHtml } from './packet-templates.js';
import { createCalendarWidget, addDaysIso } from './calendar-shared.js';

document.addEventListener('DOMContentLoaded', () => {
  // Tabs & Views
  const tabBtnCoachRoster = document.getElementById('tab-btn-coach-roster');
  const tabBtnCoachSchedule = document.getElementById('tab-btn-coach-schedule');
  const tabBtnCoachBinder = document.getElementById('tab-btn-coach-binder');
  const tabBtnRegistrations = document.getElementById('tab-btn-registrations');
  const tabBtnEvaluations = document.getElementById('tab-btn-evaluations');

  const viewCoachRoster = document.getElementById('view-coach-roster');
  const viewCoachSchedule = document.getElementById('view-coach-schedule');
  const viewCoachBinder = document.getElementById('view-coach-binder');
  const viewRegistrations = document.getElementById('view-registrations');
  const viewEvaluations = document.getElementById('view-evaluations');

  const coachCalendarMount = document.getElementById('coach-calendar-mount');

  // Header Role / Admin Switcher
  const adminSwitchLink = document.getElementById('coach-admin-switch-link');
  const teamScopeLabel = document.getElementById('coach-team-scope-label');

  // Roster Elements
  const statRoster = document.getElementById('c-stat-roster');
  const statTeamSub = document.getElementById('c-stat-team-sub');
  const statCleared = document.getElementById('c-stat-cleared');
  const statIncomplete = document.getElementById('c-stat-incomplete');
  const statMedical = document.getElementById('c-stat-medical');
  const searchInput = document.getElementById('coach-roster-search');
  const teamFilterSelect = document.getElementById('coach-team-filter');
  const rosterTbody = document.getElementById('coach-roster-tbody');

  // Field Binder Elements
  const binderGrid = document.getElementById('coach-binder-grid');

  // Dugout Emergency Modal Elements
  const emergencyModal = document.getElementById('coach-emergency-modal');
  const emergencyClose = document.getElementById('coach-emergency-close');
  const emAvatar = document.getElementById('em-player-avatar');
  const emPlayerName = document.getElementById('em-player-name');
  const emPlayerMeta = document.getElementById('em-player-meta');
  const emMedicalBox = document.getElementById('em-medical-box');
  const emPrimaryBox = document.getElementById('em-primary-box');
  const emAltBox = document.getElementById('em-alt-box');
  const emClinicBox = document.getElementById('em-clinic-box');
  const emUniformBox = document.getElementById('em-uniform-box');

  // Preview Modal
  const previewModal = document.getElementById('coach-preview-modal');
  const previewTitle = document.getElementById('coach-preview-title');
  const previewDownload = document.getElementById('coach-preview-download');
  const previewClose = document.getElementById('coach-preview-close');
  const previewBody = document.getElementById('coach-preview-body');

  let staffProfile = null;
  let currentCoachUser = null;
  let teamPlayers = [];
  let binderDocs = [];
  let unsubPlayers = null;
  let unsubBinder = null;
  let unsubScheduleTeam = null;
  let unsubSchedulePublic = null;
  let coachTeamEvents = [];
  let coachPublicEvents = [];
  let coachCalendarWidget = null;
  const avatarUrlCache = {};

  const inactiveTabClass =
    'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#111317] text-slate-400 hover:text-white border border-slate-800';

  function activateCoachTab(target) {
    [viewCoachRoster, viewCoachSchedule, viewCoachBinder, viewRegistrations, viewEvaluations].forEach((v) =>
      v?.classList.add('hidden')
    );
    [tabBtnCoachRoster, tabBtnCoachSchedule, tabBtnCoachBinder, tabBtnRegistrations, tabBtnEvaluations].forEach((b) => {
      if (b) b.className = inactiveTabClass;
    });

    if (target === 'roster') {
      viewCoachRoster?.classList.remove('hidden');
      if (tabBtnCoachRoster) {
        tabBtnCoachRoster.className =
          'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#17243B] text-[#B7F52A] border border-[#B7F52A]/40 shadow-[0_0_12px_rgba(183,245,42,0.2)]';
      }
    } else if (target === 'schedule') {
      viewCoachSchedule?.classList.remove('hidden');
      if (tabBtnCoachSchedule) {
        tabBtnCoachSchedule.className =
          'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/40 shadow-[0_0_12px_rgba(103,221,242,0.2)]';
      }
    } else if (target === 'binder') {
      viewCoachBinder?.classList.remove('hidden');
      if (tabBtnCoachBinder) {
        tabBtnCoachBinder.className =
          'px-5 py-2.5 rounded-xl font-heading font-black text-xs uppercase tracking-wider transition-all bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/40 shadow-[0_0_12px_rgba(103,221,242,0.2)]';
      }
    }
  }

  tabBtnCoachRoster?.addEventListener('click', () => activateCoachTab('roster'));
  tabBtnCoachSchedule?.addEventListener('click', () => activateCoachTab('schedule'));
  tabBtnCoachBinder?.addEventListener('click', () => activateCoachTab('binder'));

  function getInitials(name = '') {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '⚾';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function hasMedicalAlert(notes) {
    const clean = String(notes || '').trim().toLowerCase();
    return Boolean(clean && clean !== 'none' && clean !== 'n/a' && clean !== 'no' && clean !== 'na');
  }

  function formatBytes(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function hydrateCoachAvatars() {
    const nodes = rosterTbody?.querySelectorAll('[data-coach-avatar]') || [];
    nodes.forEach(async (el) => {
      const path = el.getAttribute('data-coach-avatar');
      if (!path) return;
      try {
        const url = avatarUrlCache[path] || (await getDownloadURL(ref(storage, path)));
        avatarUrlCache[path] = url;
        el.innerHTML = `<img src="${escapeHtml(url)}" alt="Player" class="w-full h-full object-cover">`;
      } catch (_) {}
    });
  }

  function coachOwnsTeamEvent(ev) {
    if (!staffProfile) return false;
    if (staffProfile.isOrgAdmin) return true;
    if (ev.visibility !== 'team') return false;
    const assigned = staffProfile.team || 'Bad Hops 11U';
    if (assigned === 'all') return true;
    if (ev.team === assigned) return true;
    if (assigned === 'Bad Hops 11U' && ['Bad Hops 11U', 'Bad Hops 11U Travel Baseball'].includes(ev.team)) return true;
    return false;
  }

  function eventVisibleToCoach(ev) {
    if (!staffProfile) return false;
    if (staffProfile.isOrgAdmin || staffProfile.team === 'all') return true;
    if (ev.visibility === 'public') return true;
    const assigned = staffProfile.team || 'Bad Hops 11U';
    if (!ev.team || ev.team === 'All NSA' || ev.team === 'All NSA Teams' || ev.team === assigned) return true;
    if (assigned === 'Bad Hops 11U' && ['Bad Hops 11U', 'Bad Hops 11U Travel Baseball'].includes(ev.team)) return true;
    return false;
  }

  function refreshCoachCalendarEvents() {
    if (!coachCalendarWidget) return;
    const map = new Map();
    coachPublicEvents.forEach((e) => map.set(e.id, e));
    coachTeamEvents.forEach((e) => {
      if (eventVisibleToCoach(e)) map.set(e.id, e);
    });
    coachCalendarWidget.setEvents(Array.from(map.values()));
  }

  function initAndStartCoachSchedule() {
    if (!coachCalendarMount || !staffProfile) return;
    const defaultTeam =
      staffProfile.team && staffProfile.team !== 'all' ? staffProfile.team : 'Bad Hops 11U';

    coachCalendarWidget = createCalendarWidget(coachCalendarMount, {
      role: staffProfile.isOrgAdmin ? 'admin' : 'coach',
      defaultTeam,
      allowPublicToggle: staffProfile.isOrgAdmin,
      allowAnyTeam: staffProfile.isOrgAdmin || staffProfile.team === 'all',
      showVisibilityBadge: true,
      canManage: true,
      canEditEvent: (ev) => coachOwnsTeamEvent(ev),
      onSaveEvent: async (payload, existingId, repeatWeeks) => {
        const cleanPayload = {
          ...payload,
          visibility: staffProfile.isOrgAdmin ? payload.visibility : 'team',
          team:
            staffProfile.isOrgAdmin || staffProfile.team === 'all'
              ? payload.team || defaultTeam
              : defaultTeam
        };

        if (existingId) {
          await updateDoc(doc(db, 'schedule_events', existingId), {
            ...cleanPayload,
            updatedBy: currentCoachUser?.email || '',
            updatedAt: serverTimestamp()
          });
        } else {
          for (let i = 0; i < repeatWeeks; i++) {
            await addDoc(collection(db, 'schedule_events'), {
              ...cleanPayload,
              date: addDaysIso(cleanPayload.date, i * 7),
              createdBy: currentCoachUser?.email || '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          }
        }
      },
      onDeleteEvent: async (ev) => {
        await deleteDoc(doc(db, 'schedule_events', ev.id));
      }
    });

    unsubScheduleTeam = onSnapshot(
      query(collection(db, 'schedule_events'), where('visibility', '==', 'team')),
      (snap) => {
        coachTeamEvents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        refreshCoachCalendarEvents();
      },
      (err) => console.warn('Coach team schedule error:', err)
    );

    unsubSchedulePublic = onSnapshot(
      query(collection(db, 'schedule_events'), where('visibility', '==', 'public')),
      (snap) => {
        coachPublicEvents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        refreshCoachCalendarEvents();
      },
      (err) => console.warn('Coach public schedule error:', err)
    );
  }

  onAuthStateChanged(auth, async (user) => {
    if (unsubPlayers) {
      unsubPlayers();
      unsubPlayers = null;
    }
    if (unsubBinder) {
      unsubBinder();
      unsubBinder = null;
    }
    if (unsubScheduleTeam) {
      unsubScheduleTeam();
      unsubScheduleTeam = null;
    }
    if (unsubSchedulePublic) {
      unsubSchedulePublic();
      unsubSchedulePublic = null;
    }

    if (!user || !user.emailVerified) {
      staffProfile = null;
      currentCoachUser = null;
      return;
    }

    staffProfile = await getStaffProfile(user);
    if (!staffProfile.authorized) return;
    currentCoachUser = user;

    if (staffProfile.isOrgAdmin) {
      adminSwitchLink?.classList.remove('hidden');
      if (teamScopeLabel) teamScopeLabel.textContent = 'All Teams • Association Admin';
      if (statTeamSub) statTeamSub.textContent = 'All NSA teams';
    } else {
      adminSwitchLink?.classList.add('hidden');
      const scopeText = staffProfile.team === 'all' ? 'All NSA Teams' : staffProfile.team;
      if (teamScopeLabel) teamScopeLabel.textContent = `${scopeText} • Coach`;
      if (statTeamSub) statTeamSub.textContent = scopeText;
    }

    startTeamRosterSubscription();
    initAndStartCoachSchedule();
    startBinderSubscription();
  });

  function startTeamRosterSubscription() {
    if (!staffProfile) return;
    let qRef;
    if (staffProfile.isOrgAdmin || staffProfile.team === 'all') {
      qRef = collection(db, 'players');
    } else if (staffProfile.team === 'Bad Hops 11U') {
      qRef = query(collection(db, 'players'), where('team', 'in', ['Bad Hops 11U', 'Bad Hops 11U Travel Baseball']));
    } else {
      qRef = query(collection(db, 'players'), where('team', '==', staffProfile.team));
    }

    unsubPlayers = onSnapshot(
      qRef,
      (snap) => {
        teamPlayers = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.playerName || '').localeCompare(b.playerName || ''));
        populateTeamFilter();
        renderCoachRoster();
      },
      (err) => {
        console.warn('Coach roster snapshot error:', err);
      }
    );
  }

  function populateTeamFilter() {
    if (!teamFilterSelect) return;
    if (!staffProfile?.isOrgAdmin && staffProfile?.team !== 'all') {
      teamFilterSelect.classList.add('hidden');
      return;
    }
    const teams = Array.from(new Set(teamPlayers.map((p) => p.team || 'Bad Hops 11U'))).sort();
    if (teams.length <= 1) {
      teamFilterSelect.classList.add('hidden');
      return;
    }
    const prev = teamFilterSelect.value || 'all';
    teamFilterSelect.innerHTML =
      `<option value="all">All NSA Teams</option>` +
      teams.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    teamFilterSelect.value = teams.includes(prev) ? prev : 'all';
    teamFilterSelect.classList.remove('hidden');
  }

  function renderCoachRoster() {
    const selectedTeam = teamFilterSelect && !teamFilterSelect.classList.contains('hidden') ? teamFilterSelect.value : 'all';
    const term = (searchInput?.value || '').trim().toLowerCase();

    const scoped = teamPlayers.filter((p) => selectedTeam === 'all' || (p.team || 'Bad Hops 11U') === selectedTeam);

    let cleared = 0;
    let incomplete = 0;
    let medicalCount = 0;

    scoped.forEach((p) => {
      const ds = p.docSummary || {};
      const isDone = (ds.completedCount || 0) >= (ds.totalRequired || 5) && (ds.pendingReviewCount || 0) === 0;
      if (isDone) cleared += 1;
      else incomplete += 1;
      if (hasMedicalAlert(p.medicalNotes)) medicalCount += 1;
    });

    if (statRoster) statRoster.textContent = String(scoped.length);
    if (statCleared) statCleared.textContent = String(cleared);
    if (statIncomplete) statIncomplete.textContent = String(incomplete);
    if (statMedical) statMedical.textContent = String(medicalCount);

    const filtered = scoped.filter((p) => {
      if (!term) return true;
      const extraPhones = (p.additionalPhones || []).map((ph) => `${ph?.label || ''} ${ph?.phone || ''}`).join(' ');
      const hay = `${p.playerName || ''} ${p.assignedJerseyNumber || ''} ${p.positions || ''} ${p.parentName || ''} ${p.phone || ''} ${extraPhones}`.toLowerCase();
      return hay.includes(term);
    });

    if (!rosterTbody) return;
    if (filtered.length === 0) {
      rosterTbody.innerHTML = `
        <tr>
          <td colspan="7" class="p-10 text-center text-slate-400">
            No active team players match your filter yet.
          </td>
        </tr>
      `;
      return;
    }

    rosterTbody.innerHTML = filtered
      .map((p) => {
        const ds = p.docSummary || {};
        const isCleared = (ds.completedCount || 0) >= (ds.totalRequired || 5) && (ds.pendingReviewCount || 0) === 0;
        const eligBadge = isCleared
          ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Cleared ✓</span>`
          : `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">Docs Incomplete</span>`;

        const medAlert = hasMedicalAlert(p.medicalNotes)
          ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-[#F02AA8]/20 text-[#F02AA8] border border-[#F02AA8]/40">⚠️ Medical Note</span>`
          : `<span class="text-slate-500 text-[11px]">None noted</span>`;

        return `
          <tr class="group hover:bg-[#151821] transition-colors">
            <td class="p-4 pl-6 font-heading font-black text-sm text-[#67DDF2]">
              ${p.assignedJerseyNumber ? `#${escapeHtml(p.assignedJerseyNumber)}` : '<span class="text-slate-600">TBD</span>'}
            </td>
            <td class="p-4">
              <div class="flex items-center space-x-3">
                <div ${p.photoStoragePath ? `data-coach-avatar="${escapeHtml(p.photoStoragePath)}"` : ''}
                  class="w-10 h-10 rounded-full bg-[#17243B] border border-[#67DDF2]/40 overflow-hidden flex items-center justify-center font-heading text-xs font-black text-[#67DDF2] flex-shrink-0">
                  ${escapeHtml(getInitials(p.playerName))}
                </div>
                <div>
                  <div class="font-bold text-white text-sm">${escapeHtml(p.playerName)}</div>
                  <div class="text-[11px] text-slate-400">${escapeHtml(p.team || 'Bad Hops 11U')} • DOB: ${escapeHtml(p.dob || '—')}</div>
                </div>
              </div>
            </td>
            <td class="p-4">
              <div class="font-semibold text-white">${escapeHtml(p.positions || 'Utility')}</div>
              <div class="text-[11px] text-slate-400 font-mono">${escapeHtml(p.batsThrows || 'R/R')}</div>
            </td>
            <td class="p-4">
              <div class="font-semibold text-slate-200">${escapeHtml(p.parentName || '—')}</div>
              ${
                p.phone
                  ? `<a href="tel:${escapeHtml(p.phone)}" class="text-[11px] text-[#B7F52A] hover:underline font-bold">${escapeHtml(p.phone)}</a>`
                  : `<span class="text-[11px] text-slate-500">—</span>`
              }
              ${
                Array.isArray(p.additionalPhones) && p.additionalPhones.length > 0
                  ? `<span class="text-[10px] text-slate-400 ml-1">+${p.additionalPhones.length} more</span>`
                  : ''
              }
            </td>
            <td class="p-4">${medAlert}</td>
            <td class="p-4">${eligBadge}</td>
            <td class="p-4 pr-6 text-right whitespace-nowrap sticky right-0 bg-[#111317] group-hover:bg-[#151821] border-l border-slate-800/80 z-10">
              <button type="button" data-open-emergency="${escapeHtml(p.id)}"
                class="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-[#F02AA8]/40 text-[#F02AA8] font-black uppercase text-[11px] tracking-wider">
                🚑 Emergency Card
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    hydrateCoachAvatars();
  }

  searchInput?.addEventListener('input', renderCoachRoster);
  teamFilterSelect?.addEventListener('change', renderCoachRoster);

  // Open Dugout Emergency & Player Card Modal
  rosterTbody?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-open-emergency]');
    if (!btn) return;
    const p = teamPlayers.find((item) => item.id === btn.getAttribute('data-open-emergency'));
    if (!p) return;

    emPlayerName.textContent = p.playerName || 'Player';
    emPlayerMeta.textContent = `${p.team || 'Bad Hops 11U'} • ${p.assignedJerseyNumber ? `Jersey #${p.assignedJerseyNumber}` : 'Jersey TBD'} • DOB: ${p.dob || '—'} • ${p.positions || 'Utility'} (${p.batsThrows || 'R/R'})`;

    if (emAvatar) {
      emAvatar.innerHTML = escapeHtml(getInitials(p.playerName));
      if (p.photoStoragePath) {
        try {
          const url = avatarUrlCache[p.photoStoragePath] || (await getDownloadURL(ref(storage, p.photoStoragePath)));
          avatarUrlCache[p.photoStoragePath] = url;
          emAvatar.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(p.playerName)}" class="w-full h-full object-cover">`;
        } catch (_) {}
      }
    }

    const medText = String(p.medicalNotes || '').trim() || 'None reported';
    const isAlert = hasMedicalAlert(medText);
    emMedicalBox.className = isAlert
      ? 'p-4 rounded-2xl bg-red-950/60 border border-red-500/50 text-red-100 text-xs space-y-1'
      : 'p-4 rounded-2xl bg-[#151821] border border-slate-800 text-slate-300 text-xs space-y-1';
    emMedicalBox.innerHTML = `
      <div class="font-black uppercase tracking-wider text-[10px] ${isAlert ? 'text-red-300' : 'text-slate-400'}">
        ${isAlert ? '⚠️ Allergies, Medications & Rescue Instructions' : 'Medical & Allergy Notes'}
      </div>
      <div class="font-semibold leading-relaxed">${escapeHtml(medText)}</div>
    `;

    const extraPhoneButtons = Array.isArray(p.additionalPhones)
      ? p.additionalPhones
          .filter((ph) => ph && ph.phone)
          .map(
            (ph) => `
              <div class="pt-2 border-t border-slate-800/80 mt-2">
                <div class="text-[10px] font-bold uppercase text-[#67DDF2]">${escapeHtml(ph.label || 'Additional Contact')}</div>
                <a href="tel:${escapeHtml(ph.phone)}" class="mt-1 inline-block px-3.5 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-[#B7F52A]/40 text-[#B7F52A] font-black uppercase text-xs tracking-wider">📞 Call ${escapeHtml(ph.phone)}</a>
              </div>
            `
          )
          .join('')
      : '';

    emPrimaryBox.innerHTML = `
      <div class="text-[10px] font-bold uppercase text-slate-400">Primary Parent / Guardian</div>
      <div class="font-bold text-white text-sm mt-0.5">${escapeHtml(p.parentName || '—')}</div>
      ${
        p.phone
          ? `<a href="tel:${escapeHtml(p.phone)}" class="mt-2 inline-block px-4 py-2 rounded-xl bg-[#B7F52A] text-[#111317] font-black uppercase text-xs tracking-wider">📞 Call ${escapeHtml(p.phone)}</a>`
          : `<span class="text-xs text-slate-500">No primary phone listed</span>`
      }
      ${extraPhoneButtons}
    `;

    const em = p.emergencyInfo || {};
    emAltBox.innerHTML = `
      <div class="text-[10px] font-bold uppercase text-slate-400">Alternate Emergency Contact</div>
      <div class="font-bold text-white text-sm mt-0.5">${escapeHtml(em.altContact || 'Not submitted yet')} ${em.altRelationship ? `<span class="text-xs text-slate-400 font-normal">(${escapeHtml(em.altRelationship)})</span>` : ''}</div>
      ${
        em.altPhone
          ? `<a href="tel:${escapeHtml(em.altPhone)}" class="mt-2 inline-block px-4 py-2 rounded-xl bg-[#67DDF2] text-[#111317] font-black uppercase text-xs tracking-wider">📞 Call ${escapeHtml(em.altPhone)}</a>`
          : `<span class="text-xs text-slate-500">Completed once parent signs Emergency Auth</span>`
      }
    `;

    emClinicBox.textContent = em.clinicName || 'Not specified';

    const u = p.uniformOrder || {};
    emUniformBox.textContent = p.uniformSubmitted
      ? `Jersey: ${u.jerseySize || '—'} • Hat: ${u.hatInches || '—'} • Back Name: "${u.jerseyLastName || '—'}" • Number Choices: #${u.firstChoiceNumber || '?'} / #${u.secondChoiceNumber || '?'}`
      : 'Uniform order not submitted yet';

    emergencyModal?.classList.remove('hidden');
  });

  emergencyClose?.addEventListener('click', () => emergencyModal?.classList.add('hidden'));

  // ==========================================
  // COACHES FIELD BINDER (Permits & COI)
  // ==========================================
  function startBinderSubscription() {
    const q = query(collection(db, 'org_documents'), where('visibility', '==', 'coach'));
    unsubBinder = onSnapshot(
      q,
      (snap) => {
        binderDocs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return tb - ta;
          });
        renderBinder();
      },
      (err) => {
        console.warn('Coach binder snapshot error:', err);
      }
    );
  }

  function renderBinder() {
    if (!binderGrid) return;
    if (binderDocs.length === 0) {
      binderGrid.innerHTML = `
        <div class="col-span-full p-8 rounded-2xl bg-[#151821] border border-slate-800 text-center text-xs text-slate-400">
          No Field Binder documents posted yet. Association Admins can upload Field Permits, Insurance Certificates (COI), and Coaching Playbooks under the <strong>Coaches Field Binder</strong> tier in the Admin Portal.
        </div>
      `;
      return;
    }

    binderGrid.innerHTML = binderDocs
      .map(
        (item) => `
        <div class="p-5 rounded-2xl bg-[#151821] border border-slate-800 flex flex-col justify-between space-y-4">
          <div class="space-y-2">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/30">
              ${escapeHtml(item.category || 'Field Binder')}
            </span>
            <h4 class="font-heading text-sm font-black text-white pt-1">${escapeHtml(item.title || item.fileName)}</h4>
            ${item.description ? `<p class="text-xs text-slate-400 leading-relaxed">${escapeHtml(item.description)}</p>` : ''}
            <p class="text-[10px] text-slate-500">${escapeHtml(item.fileName)} • ${escapeHtml(formatBytes(item.fileSize))}</p>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-3 border-t border-slate-800">
            <button type="button" data-binder-preview="${escapeHtml(item.id)}"
              class="py-2 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] text-[11px] font-black uppercase">
              Preview
            </button>
            <button type="button" data-binder-download="${escapeHtml(item.id)}"
              class="py-2 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-[11px] font-black uppercase">
              Open / Save
            </button>
          </div>
        </div>
      `
      )
      .join('');
  }

  binderGrid?.addEventListener('click', async (e) => {
    const prevBtn = e.target.closest('[data-binder-preview]');
    const dlBtn = e.target.closest('[data-binder-download]');
    const id = prevBtn?.getAttribute('data-binder-preview') || dlBtn?.getAttribute('data-binder-download');
    if (!id) return;

    const item = binderDocs.find((d) => d.id === id);
    if (!item) return;
    try {
      const url = await getDownloadURL(ref(storage, item.storagePath));
      if (prevBtn) {
        previewTitle.textContent = item.title || item.fileName || 'Field Binder Document';
        previewDownload.href = url;
        const isPdf = String(item.mimeType || item.fileName).toLowerCase().includes('pdf');
        previewBody.innerHTML = isPdf
          ? `<iframe src="${escapeHtml(url)}" class="w-full h-full border-0" title="PDF Preview"></iframe>`
          : `<img src="${escapeHtml(url)}" alt="${escapeHtml(item.title)}" class="max-w-full max-h-full object-contain p-4">`;
        previewModal?.classList.remove('hidden');
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      alert('Unable to open document: ' + err.message);
    }
  });

  previewClose?.addEventListener('click', () => {
    previewModal?.classList.add('hidden');
    if (previewBody) previewBody.innerHTML = '';
  });
});
