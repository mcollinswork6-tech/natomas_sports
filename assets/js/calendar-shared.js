// Shared Interactive Calendar & Scheduler Engine (Public, Family Portal, Coaches Portal, Association Admin)
import { escapeHtml } from './packet-templates.js';

export const EVENT_TYPE_META = {
  practice: {
    label: 'Practice',
    icon: '⚾',
    badgeCls: 'bg-[#B7F52A]/15 text-[#B7F52A] border border-[#B7F52A]/40',
    pillCls: 'bg-[#B7F52A]/15 hover:bg-[#B7F52A]/25 text-[#B7F52A] border border-[#B7F52A]/35',
    dotCls: 'bg-[#B7F52A]'
  },
  game: {
    label: 'Game',
    icon: '🔥',
    badgeCls: 'bg-[#F02AA8]/15 text-[#F02AA8] border border-[#F02AA8]/40',
    pillCls: 'bg-[#F02AA8]/15 hover:bg-[#F02AA8]/25 text-[#F02AA8] border border-[#F02AA8]/35',
    dotCls: 'bg-[#F02AA8]'
  },
  tournament: {
    label: 'Tournament',
    icon: '🏆',
    badgeCls: 'bg-amber-500/15 text-amber-300 border border-amber-500/40',
    pillCls: 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35',
    dotCls: 'bg-amber-400'
  },
  tryout: {
    label: 'Tryout / Clinic',
    icon: '🎯',
    badgeCls: 'bg-[#67DDF2]/15 text-[#67DDF2] border border-[#67DDF2]/40',
    pillCls: 'bg-[#67DDF2]/15 hover:bg-[#67DDF2]/25 text-[#67DDF2] border border-[#67DDF2]/35',
    dotCls: 'bg-[#67DDF2]'
  },
  meeting: {
    label: 'Meeting / Event',
    icon: '📣',
    badgeCls: 'bg-purple-500/15 text-purple-300 border border-purple-500/40',
    pillCls: 'bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/35',
    dotCls: 'bg-purple-400'
  }
};

export function toLocalIsoDate(d = new Date()) {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${da}`;
}

export function addDaysIso(isoDate, days) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return toLocalIsoDate(dt);
}

export function formatTime12h(time24, compact = false) {
  if (!time24 || !String(time24).includes(':')) return '';
  const [hStr, mStr] = String(time24).split(':');
  let h = parseInt(hStr, 10);
  const m = mStr || '00';
  if (isNaN(h)) return time24;
  const suffix = h >= 12 ? (compact ? 'p' : ' PM') : compact ? 'a' : ' AM';
  h = h % 12 || 12;
  if (compact && m === '00') return `${h}${suffix}`;
  return `${h}:${m}${suffix}`;
}

export function formatTimeRange(startTime, endTime) {
  const s = formatTime12h(startTime);
  const e = formatTime12h(endTime);
  if (s && e) return `${s} – ${e}`;
  if (s) return s;
  return 'Time TBD';
}

export function formatHumanDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function getDateBadgeParts(isoDate) {
  const [y, m, d] = String(isoDate || '').split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (isNaN(dt.getTime())) return { mon: 'TBD', day: '--', dow: '' };
  return {
    mon: dt.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(dt.getDate()),
    dow: dt.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()
  };
}

function getMapsUrl(locationName, locationAddress) {
  const q = [locationName, locationAddress].filter(Boolean).join(', ').trim();
  if (!q) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const DOW_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Mounts an interactive Month Grid + Upcoming Schedule List + Detail/Editor Modals.
 */
export function createCalendarWidget(containerEl, config = {}) {
  if (!containerEl) return null;

  const {
    role = 'public', // 'public' | 'parent' | 'coach' | 'admin'
    defaultView = 'month', // 'month' | 'list'
    defaultTeam = 'Bad Hops 11U',
    allowPublicToggle = false,
    allowAnyTeam = false,
    showVisibilityBadge = false,
    canManage = false,
    canEditEvent = () => false,
    onSaveEvent = null, // async (payload, existingId, repeatWeeks) => void
    onDeleteEvent = null // async (eventObj) => void
  } = config;

  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth(); // 0-11
  let selectedDateIso = toLocalIsoDate(now);
  let activeView = defaultView; // 'month' | 'list'
  let listScope = 'upcoming'; // 'upcoming' | 'all'
  let activeTypeFilter = 'all';
  let activeTeamFilter = 'all';
  let allEvents = [];

  // Ensure singleton modals exist once in document.body
  const uid = `cal_${Math.random().toString(36).slice(2, 8)}`;

  containerEl.innerHTML = `
    <div class="space-y-5">
      <!-- Top Calendar Control Bar -->
      <div class="bg-[#111317] border border-slate-800 rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <!-- Left: Month Navigation -->
        <div class="flex items-center justify-between sm:justify-start gap-3">
          <div class="flex items-center gap-1.5">
            <button type="button" data-cal-prev
              class="w-9 h-9 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-slate-700 text-white font-black flex items-center justify-center transition-colors"
              title="Previous Month">
              &lsaquo;
            </button>
            <button type="button" data-cal-today
              class="px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-slate-700 text-[#67DDF2] text-xs font-black uppercase tracking-wider transition-colors">
              Today
            </button>
            <button type="button" data-cal-next
              class="w-9 h-9 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-slate-700 text-white font-black flex items-center justify-center transition-colors"
              title="Next Month">
              &rsaquo;
            </button>
          </div>
          <h3 data-cal-month-label class="font-heading text-lg sm:text-xl font-black text-white uppercase tracking-wider"></h3>
        </div>

        <!-- Right: View Toggle, Filters & Add Button -->
        <div class="flex items-center flex-wrap gap-2">
          <div class="inline-flex rounded-xl bg-[#0b0c0e] p-1 border border-slate-800">
            <button type="button" data-cal-view="month"
              class="px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors">
              📅 Month Grid
            </button>
            <button type="button" data-cal-view="list"
              class="px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-colors">
              📋 Schedule List
            </button>
          </div>

          <select data-cal-type-filter
            class="px-3 py-2 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#67DDF2]">
            <option value="all">All Event Types</option>
            <option value="practice">⚾ Practices</option>
            <option value="game">🔥 Games</option>
            <option value="tournament">🏆 Tournaments</option>
            <option value="tryout">🎯 Tryouts &amp; Clinics</option>
            <option value="meeting">📣 Meetings &amp; Events</option>
          </select>

          <select data-cal-team-filter
            class="hidden px-3 py-2 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#67DDF2]">
            <option value="all">All Teams</option>
          </select>

          ${
            canManage
              ? `<button type="button" data-cal-add-btn
                  class="px-4 py-2 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-xs font-black uppercase tracking-wider transition-colors shadow-[0_0_14px_rgba(183,245,42,0.2)]">
                  + Schedule Event
                </button>`
              : ''
          }
        </div>
      </div>

      <!-- MONTH GRID VIEW -->
      <div data-cal-month-wrap class="space-y-4">
        <div class="bg-[#111317] border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
          <!-- Day of Week Header -->
          <div class="grid grid-cols-7 bg-[#17243B]/80 border-b border-slate-800 text-center">
            ${DOW_HEADERS.map(
              (d) => `<div class="py-2.5 text-[11px] font-black uppercase tracking-wider text-slate-300">${d}</div>`
            ).join('')}
          </div>
          <!-- 7-Col Cells -->
          <div data-cal-grid class="grid grid-cols-7 divide-x divide-y divide-slate-800/70 bg-[#0e1015]"></div>
        </div>

        <!-- Selected Day Agenda Strip -->
        <div class="bg-[#111317] border border-slate-800 rounded-3xl p-5 space-y-3">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <span class="text-[10px] font-black uppercase tracking-widest text-[#67DDF2]">Selected Date</span>
              <h4 data-cal-selected-heading class="font-heading text-base font-black text-white uppercase"></h4>
            </div>
            ${
              canManage
                ? `<button type="button" data-cal-add-selected
                    class="px-3 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-[#B7F52A]/40 text-[#B7F52A] text-xs font-black uppercase tracking-wider">
                    + Add on This Day
                  </button>`
                : ''
            }
          </div>
          <div data-cal-selected-list class="space-y-2.5"></div>
        </div>
      </div>

      <!-- SCHEDULE LIST VIEW -->
      <div data-cal-list-wrap class="hidden bg-[#111317] border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xl">
        <div class="flex items-center justify-between flex-wrap gap-2 border-b border-slate-800 pb-3">
          <div class="inline-flex rounded-xl bg-[#0b0c0e] p-1 border border-slate-800">
            <button type="button" data-cal-scope="upcoming"
              class="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider">
              Upcoming Schedule
            </button>
            <button type="button" data-cal-scope="all"
              class="px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider">
              Include Past Events
            </button>
          </div>
          <span data-cal-list-count class="text-xs font-semibold text-slate-400"></span>
        </div>
        <div data-cal-list-items class="space-y-3"></div>
      </div>
    </div>
  `;

  // Inject Modals (Detail + Editor) scoped to this widget instance
  const modalsWrap = document.createElement('div');
  modalsWrap.id = `${uid}_modals`;
  modalsWrap.innerHTML = `
    <!-- EVENT DETAIL MODAL -->
    <div data-cal-detail-modal class="fixed inset-0 z-50 hidden bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-[#111317] border border-slate-700 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl relative">
        <div class="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div class="space-y-1.5 min-w-0">
            <div data-cal-detail-badges class="flex items-center flex-wrap gap-1.5"></div>
            <h3 data-cal-detail-title class="font-heading text-xl font-black text-white leading-snug"></h3>
          </div>
          <button type="button" data-cal-detail-close class="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex-shrink-0">✕</button>
        </div>

        <div data-cal-detail-body class="space-y-3 text-xs"></div>

        <div data-cal-detail-actions class="hidden pt-3 border-t border-slate-800 flex items-center justify-between gap-2"></div>
      </div>
    </div>

    ${
      canManage
        ? `
    <!-- EVENT CREATE / EDIT MODAL -->
    <div data-cal-editor-modal class="fixed inset-0 z-50 hidden bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-[#111317] border border-slate-700 rounded-3xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl relative">
        <div class="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <span class="text-[10px] font-black uppercase tracking-widest text-[#B7F52A]">${
              role === 'admin' ? 'Association & Team Scheduler' : 'Team Scheduler'
            }</span>
            <h3 data-cal-editor-heading class="font-heading text-xl font-black text-white uppercase">Schedule Event</h3>
          </div>
          <button type="button" data-cal-editor-close class="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300">✕</button>
        </div>

        <form data-cal-editor-form class="space-y-3.5 text-xs">
          <input type="hidden" data-f-id value="">

          <div>
            <label class="block font-bold text-slate-300 uppercase mb-1">Event Title *</label>
            <input type="text" data-f-title required placeholder="e.g. Fielding & Cage Practice, Doubleheader vs Elk Grove"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white placeholder-slate-500">
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Event Type *</label>
              <select data-f-type class="w-full px-3 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white font-bold">
                <option value="practice">⚾ Practice</option>
                <option value="game">🔥 Game</option>
                <option value="tournament">🏆 Tournament</option>
                <option value="tryout">🎯 Tryout / Clinic</option>
                <option value="meeting">📣 Meeting / Event</option>
              </select>
            </div>

            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Team *</label>
              ${
                allowAnyTeam
                  ? `<input type="text" data-f-team required value="${escapeHtml(defaultTeam)}" placeholder="Bad Hops 11U or All NSA"
                      class="w-full px-3 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white">`
                  : `<input type="text" data-f-team readonly value="${escapeHtml(defaultTeam)}"
                      class="w-full px-3 py-2.5 rounded-xl bg-[#0e131f] border border-slate-800 text-slate-300 font-bold cursor-not-allowed">`
              }
            </div>

            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Calendar Visibility *</label>
              ${
                allowPublicToggle
                  ? `<select data-f-visibility class="w-full px-3 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white font-bold">
                      <option value="team">🔒 Team Portal Only</option>
                      <option value="public">🌐 Public Website + Portals</option>
                    </select>`
                  : `<input type="hidden" data-f-visibility value="team">
                     <div class="px-3 py-2.5 rounded-xl bg-[#0e131f] border border-slate-800 text-[#B7F52A] font-bold">🔒 Team Only</div>`
              }
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Date *</label>
              <input type="date" data-f-date required
                class="w-full px-3 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white">
            </div>
            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Start Time</label>
              <input type="time" data-f-start
                class="w-full px-3 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white">
            </div>
            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">End Time</label>
              <input type="time" data-f-end
                class="w-full px-3 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white">
            </div>
          </div>

          <div data-f-repeat-wrap>
            <label class="block font-bold text-[#67DDF2] uppercase mb-1">Repeat Weekly (Optional)</label>
            <select data-f-repeat class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white">
              <option value="1">Does not repeat (Single date)</option>
              <option value="2">Repeat weekly for 2 weeks</option>
              <option value="4">Repeat weekly for 4 weeks</option>
              <option value="6">Repeat weekly for 6 weeks</option>
              <option value="8">Repeat weekly for 8 weeks</option>
            </select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Field / Facility Name</label>
              <input type="text" data-f-loc-name placeholder="e.g. North Natomas Regional Park — Field 2"
                class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white placeholder-slate-500">
            </div>
            <div>
              <label class="block font-bold text-slate-300 uppercase mb-1">Address / City (Map Link)</label>
              <input type="text" data-f-loc-addr placeholder="e.g. 2501 New Market Dr, Sacramento, CA"
                class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white placeholder-slate-500">
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-300 uppercase mb-1">Warmup / Uniform Instructions</label>
            <input type="text" data-f-arrival placeholder="e.g. Arrive 30 min early for stretch • Black Jersey & White Pants"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white placeholder-slate-500">
          </div>

          <div>
            <label class="block font-bold text-slate-300 uppercase mb-1">Additional Notes</label>
            <textarea data-f-notes rows="2" placeholder="Optional game details, cage assignments, or equipment reminders..."
              class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white placeholder-slate-500"></textarea>
          </div>

          <div class="pt-2 flex items-center justify-end gap-2">
            <button type="button" data-cal-editor-cancel
              class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold uppercase">
              Cancel
            </button>
            <button type="submit" data-cal-editor-submit
              class="px-5 py-2.5 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] font-black uppercase tracking-wider">
              Save to Schedule
            </button>
          </div>
        </form>
      </div>
    </div>
    `
        : ''
    }
  `;
  document.body.appendChild(modalsWrap);

  // Element References
  const monthLabelEl = containerEl.querySelector('[data-cal-month-label]');
  const prevBtn = containerEl.querySelector('[data-cal-prev]');
  const todayBtn = containerEl.querySelector('[data-cal-today]');
  const nextBtn = containerEl.querySelector('[data-cal-next]');
  const viewBtns = containerEl.querySelectorAll('[data-cal-view]');
  const typeFilterSelect = containerEl.querySelector('[data-cal-type-filter]');
  const teamFilterSelect = containerEl.querySelector('[data-cal-team-filter]');
  const addBtn = containerEl.querySelector('[data-cal-add-btn]');
  const addSelectedBtn = containerEl.querySelector('[data-cal-add-selected]');

  const monthWrap = containerEl.querySelector('[data-cal-month-wrap]');
  const gridEl = containerEl.querySelector('[data-cal-grid]');
  const selectedHeadingEl = containerEl.querySelector('[data-cal-selected-heading]');
  const selectedListEl = containerEl.querySelector('[data-cal-selected-list]');

  const listWrap = containerEl.querySelector('[data-cal-list-wrap]');
  const scopeBtns = containerEl.querySelectorAll('[data-cal-scope]');
  const listCountEl = containerEl.querySelector('[data-cal-list-count]');
  const listItemsEl = containerEl.querySelector('[data-cal-list-items]');

  const detailModal = modalsWrap.querySelector('[data-cal-detail-modal]');
  const detailBadges = modalsWrap.querySelector('[data-cal-detail-badges]');
  const detailTitle = modalsWrap.querySelector('[data-cal-detail-title]');
  const detailBody = modalsWrap.querySelector('[data-cal-detail-body]');
  const detailActions = modalsWrap.querySelector('[data-cal-detail-actions]');
  const detailClose = modalsWrap.querySelector('[data-cal-detail-close]');

  const editorModal = modalsWrap.querySelector('[data-cal-editor-modal]');
  const editorHeading = modalsWrap.querySelector('[data-cal-editor-heading]');
  const editorForm = modalsWrap.querySelector('[data-cal-editor-form]');
  const editorClose = modalsWrap.querySelector('[data-cal-editor-close]');
  const editorCancel = modalsWrap.querySelector('[data-cal-editor-cancel]');
  const editorSubmit = modalsWrap.querySelector('[data-cal-editor-submit]');

  function getFilteredEvents() {
    return allEvents
      .filter((ev) => {
        if (activeTypeFilter !== 'all' && (ev.eventType || 'practice') !== activeTypeFilter) return false;
        if (activeTeamFilter !== 'all' && (ev.team || 'Bad Hops 11U') !== activeTeamFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const da = `${a.date || ''}T${a.startTime || '00:00'}`;
        const db = `${b.date || ''}T${b.startTime || '00:00'}`;
        return da.localeCompare(db);
      });
  }

  function populateTeamFilterOptions() {
    if (!teamFilterSelect) return;
    const teams = Array.from(new Set(allEvents.map((e) => e.team).filter(Boolean))).sort();
    if (teams.length <= 1) {
      teamFilterSelect.classList.add('hidden');
      return;
    }
    const prev = teamFilterSelect.value || 'all';
    teamFilterSelect.innerHTML =
      `<option value="all">All Teams</option>` +
      teams.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    teamFilterSelect.value = teams.includes(prev) ? prev : 'all';
    teamFilterSelect.classList.remove('hidden');
  }

  function renderEventCardHtml(ev) {
    const meta = EVENT_TYPE_META[ev.eventType] || EVENT_TYPE_META.practice;
    const parts = getDateBadgeParts(ev.date);
    const mapsUrl = getMapsUrl(ev.locationName, ev.locationAddress);
    const editable = canManage && canEditEvent(ev);
    const visBadge = showVisibilityBadge
      ? ev.visibility === 'public'
        ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">🌐 Public</span>`
        : `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#17243B] text-slate-300 border border-slate-700">🔒 Team Only</span>`
      : '';

    return `
      <div class="p-4 rounded-2xl bg-[#151821] border border-slate-800 hover:border-slate-700 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-start gap-3.5 min-w-0">
          <!-- Date Tile -->
          <div class="w-14 py-2 rounded-2xl bg-[#17243B] border border-slate-700/80 text-center flex-shrink-0">
            <div class="text-[10px] font-black uppercase text-[#67DDF2] leading-none">${escapeHtml(parts.mon)}</div>
            <div class="font-heading text-xl font-black text-white leading-tight mt-0.5">${escapeHtml(parts.day)}</div>
            <div class="text-[9px] font-bold uppercase text-slate-400 leading-none">${escapeHtml(parts.dow)}</div>
          </div>

          <div class="space-y-1 min-w-0">
            <div class="flex items-center flex-wrap gap-1.5">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${meta.badgeCls}">${meta.icon} ${escapeHtml(meta.label)}</span>
              ${ev.team ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/30">${escapeHtml(ev.team)}</span>` : ''}
              ${visBadge}
            </div>
            <button type="button" data-cal-open-event="${escapeHtml(ev.id)}"
              class="font-heading text-sm sm:text-base font-black text-white hover:text-[#67DDF2] text-left block truncate max-w-full">
              ${escapeHtml(ev.title || 'Scheduled Event')}
            </button>
            <div class="text-xs text-slate-300 font-semibold">
              🕒 ${escapeHtml(formatTimeRange(ev.startTime, ev.endTime))}
              ${ev.locationName ? ` <span class="text-slate-500">•</span> 📍 ${escapeHtml(ev.locationName)}` : ''}
            </div>
            ${ev.arrivalNote ? `<div class="text-[11px] text-[#B7F52A] font-semibold">${escapeHtml(ev.arrivalNote)}</div>` : ''}
          </div>
        </div>

        <div class="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
          ${
            mapsUrl
              ? `<a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer"
                  class="px-3 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-[#67DDF2]/40 text-[#67DDF2] text-[11px] font-black uppercase tracking-wider whitespace-nowrap">
                  📍 Map
                </a>`
              : ''
          }
          <button type="button" data-cal-open-event="${escapeHtml(ev.id)}"
            class="px-3 py-1.5 rounded-xl bg-[#111317] hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-bold uppercase whitespace-nowrap">
            Details
          </button>
          ${
            editable
              ? `<button type="button" data-cal-edit-event="${escapeHtml(ev.id)}"
                  class="px-3 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#213354] border border-[#B7F52A]/40 text-[#B7F52A] text-[11px] font-black uppercase whitespace-nowrap">
                  Edit
                </button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  function render() {
    if (monthLabelEl) {
      monthLabelEl.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
    }

    viewBtns.forEach((btn) => {
      const mode = btn.getAttribute('data-cal-view');
      btn.className =
        mode === activeView
          ? 'px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider bg-[#67DDF2] text-[#111317]'
          : 'px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white';
    });

    scopeBtns.forEach((btn) => {
      const sc = btn.getAttribute('data-cal-scope');
      btn.className =
        sc === listScope
          ? 'px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider bg-[#B7F52A] text-[#111317]'
          : 'px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white';
    });

    const filtered = getFilteredEvents();
    const byDate = {};
    filtered.forEach((ev) => {
      if (!ev.date) return;
      if (!byDate[ev.date]) byDate[ev.date] = [];
      byDate[ev.date].push(ev);
    });

    if (activeView === 'month') {
      monthWrap?.classList.remove('hidden');
      listWrap?.classList.add('hidden');
      renderMonthGrid(byDate);
      renderSelectedDayAgenda(byDate);
    } else {
      monthWrap?.classList.add('hidden');
      listWrap?.classList.remove('hidden');
      renderScheduleList(filtered);
    }
  }

  function renderMonthGrid(byDate) {
    if (!gridEl) return;
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const todayIso = toLocalIsoDate(new Date());

    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
    const cellsHtml = [];

    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(viewYear, viewMonth, i - startWeekday + 1);
      const cellIso = toLocalIsoDate(cellDate);
      const inCurrentMonth = cellDate.getMonth() === viewMonth;
      const isToday = cellIso === todayIso;
      const isSelected = cellIso === selectedDateIso;
      const dayEvents = byDate[cellIso] || [];

      const pillsHtml = dayEvents
        .slice(0, 3)
        .map((ev) => {
          const meta = EVENT_TYPE_META[ev.eventType] || EVENT_TYPE_META.practice;
          const timeCompact = formatTime12h(ev.startTime, true);
          return `
            <button type="button" data-cal-open-event="${escapeHtml(ev.id)}"
              class="hidden sm:block w-full text-left px-1.5 py-0.5 rounded text-[10px] font-bold truncate ${meta.pillCls}">
              ${timeCompact ? `<span class="opacity-85">${escapeHtml(timeCompact)}</span> ` : ''}${escapeHtml(ev.title)}
            </button>
          `;
        })
        .join('');

      const overflowHtml =
        dayEvents.length > 3
          ? `<div class="hidden sm:block text-[10px] font-black text-[#67DDF2] pl-1">+${dayEvents.length - 3} more</div>`
          : '';

      const mobileDotsHtml =
        dayEvents.length > 0
          ? `<div class="flex sm:hidden items-center justify-center gap-1 mt-1.5 flex-wrap">
              ${dayEvents
                .slice(0, 4)
                .map((ev) => {
                  const meta = EVENT_TYPE_META[ev.eventType] || EVENT_TYPE_META.practice;
                  return `<span class="w-1.5 h-1.5 rounded-full ${meta.dotCls}"></span>`;
                })
                .join('')}
            </div>`
          : '';

      cellsHtml.push(`
        <div data-cal-day="${cellIso}"
          class="min-h-[68px] sm:min-h-[112px] p-1.5 sm:p-2 transition-colors cursor-pointer flex flex-col justify-between ${
            inCurrentMonth ? 'bg-[#111317] hover:bg-[#151924]' : 'bg-[#0a0c10] opacity-45 hover:opacity-75'
          } ${isSelected ? 'ring-2 ring-inset ring-[#67DDF2]' : ''}">
          <div>
            <div class="flex items-center justify-between">
              <span class="w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${
                isToday
                  ? 'bg-[#B7F52A] text-[#111317]'
                  : isSelected
                  ? 'text-[#67DDF2]'
                  : 'text-slate-300'
              }">
                ${cellDate.getDate()}
              </span>
              ${
                canManage && inCurrentMonth
                  ? `<button type="button" data-cal-quick-add="${cellIso}"
                      class="hidden sm:inline-flex w-5 h-5 rounded-md hover:bg-[#17243B] text-slate-500 hover:text-[#B7F52A] items-center justify-center text-xs font-black"
                      title="Schedule event on ${cellIso}">+</button>`
                  : ''
              }
            </div>
            <div class="mt-1 space-y-1">
              ${pillsHtml}
              ${overflowHtml}
              ${mobileDotsHtml}
            </div>
          </div>
        </div>
      `);
    }

    gridEl.innerHTML = cellsHtml.join('');
  }

  function renderSelectedDayAgenda(byDate) {
    if (selectedHeadingEl) {
      selectedHeadingEl.textContent = formatHumanDate(selectedDateIso);
    }
    if (!selectedListEl) return;
    const dayEvents = byDate[selectedDateIso] || [];
    if (dayEvents.length === 0) {
      selectedListEl.innerHTML = `
        <div class="p-5 rounded-2xl bg-[#151821] border border-slate-800/80 text-xs text-slate-400 text-center">
          No events scheduled on this day.
        </div>
      `;
      return;
    }
    selectedListEl.innerHTML = dayEvents.map(renderEventCardHtml).join('');
  }

  function renderScheduleList(filtered) {
    const todayIso = toLocalIsoDate(new Date());
    const items = listScope === 'upcoming' ? filtered.filter((ev) => (ev.date || '') >= todayIso) : filtered;

    if (listCountEl) {
      listCountEl.textContent = `${items.length} event${items.length === 1 ? '' : 's'}`;
    }
    if (!listItemsEl) return;
    if (items.length === 0) {
      listItemsEl.innerHTML = `
        <div class="p-8 rounded-2xl bg-[#151821] border border-slate-800 text-center text-xs text-slate-400">
          ${
            listScope === 'upcoming'
              ? 'No upcoming events scheduled yet.'
              : 'No events match your current filter.'
          }
        </div>
      `;
      return;
    }
    listItemsEl.innerHTML = items.map(renderEventCardHtml).join('');
  }

  function openDetailModal(eventId) {
    const ev = allEvents.find((x) => x.id === eventId);
    if (!ev || !detailModal) return;

    const meta = EVENT_TYPE_META[ev.eventType] || EVENT_TYPE_META.practice;
    const mapsUrl = getMapsUrl(ev.locationName, ev.locationAddress);
    const editable = canManage && canEditEvent(ev);

    detailBadges.innerHTML = `
      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${meta.badgeCls}">${meta.icon} ${escapeHtml(meta.label)}</span>
      ${ev.team ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/30">${escapeHtml(ev.team)}</span>` : ''}
      ${
        showVisibilityBadge
          ? ev.visibility === 'public'
            ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">🌐 Public</span>`
            : `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-800 text-slate-300">🔒 Team Only</span>`
          : ''
      }
    `;
    detailTitle.textContent = ev.title || 'Scheduled Event';

    detailBody.innerHTML = `
      <div class="p-4 rounded-2xl bg-[#151821] border border-slate-800 space-y-2.5">
        <div>
          <span class="text-[10px] font-bold uppercase text-slate-400 block">Date &amp; Time</span>
          <span class="text-white font-bold text-sm">${escapeHtml(formatHumanDate(ev.date))}</span>
          <span class="block text-[#67DDF2] font-semibold mt-0.5">${escapeHtml(formatTimeRange(ev.startTime, ev.endTime))}</span>
        </div>

        ${
          ev.locationName || ev.locationAddress
            ? `<div class="pt-2 border-t border-slate-800/80 flex items-start justify-between gap-3">
                <div>
                  <span class="text-[10px] font-bold uppercase text-slate-400 block">Location</span>
                  ${ev.locationName ? `<span class="text-white font-bold block">${escapeHtml(ev.locationName)}</span>` : ''}
                  ${ev.locationAddress ? `<span class="text-slate-400 text-[11px] block">${escapeHtml(ev.locationAddress)}</span>` : ''}
                </div>
                ${
                  mapsUrl
                    ? `<a href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer"
                        class="px-3 py-1.5 rounded-xl bg-[#B7F52A] text-[#111317] font-black uppercase text-[11px] whitespace-nowrap flex-shrink-0">
                        📍 Open Map
                      </a>`
                    : ''
                }
              </div>`
            : ''
        }

        ${
          ev.arrivalNote
            ? `<div class="pt-2 border-t border-slate-800/80">
                <span class="text-[10px] font-bold uppercase text-slate-400 block">Arrival &amp; Uniform</span>
                <span class="text-[#B7F52A] font-semibold">${escapeHtml(ev.arrivalNote)}</span>
              </div>`
            : ''
        }

        ${
          ev.notes
            ? `<div class="pt-2 border-t border-slate-800/80">
                <span class="text-[10px] font-bold uppercase text-slate-400 block">Details &amp; Notes</span>
                <p class="text-slate-300 leading-relaxed whitespace-pre-line">${escapeHtml(ev.notes)}</p>
              </div>`
            : ''
        }
      </div>
    `;

    if (editable && detailActions) {
      detailActions.classList.remove('hidden');
      detailActions.innerHTML = `
        <button type="button" data-cal-modal-delete="${escapeHtml(ev.id)}"
          class="px-3.5 py-2 rounded-xl bg-red-950/70 hover:bg-red-900 text-red-200 border border-red-500/40 text-xs font-bold uppercase">
          Delete Event
        </button>
        <button type="button" data-cal-modal-edit="${escapeHtml(ev.id)}"
          class="px-4 py-2 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-xs font-black uppercase tracking-wider">
          Edit Event
        </button>
      `;
    } else if (detailActions) {
      detailActions.classList.add('hidden');
      detailActions.innerHTML = '';
    }

    detailModal.classList.remove('hidden');
  }

  function openEditorModal(existingEv = null, prefillDateIso = '') {
    if (!editorModal || !editorForm) return;
    editorForm.reset();

    const idField = editorForm.querySelector('[data-f-id]');
    const titleField = editorForm.querySelector('[data-f-title]');
    const typeField = editorForm.querySelector('[data-f-type]');
    const teamField = editorForm.querySelector('[data-f-team]');
    const visField = editorForm.querySelector('[data-f-visibility]');
    const dateField = editorForm.querySelector('[data-f-date]');
    const startField = editorForm.querySelector('[data-f-start]');
    const endField = editorForm.querySelector('[data-f-end]');
    const repeatWrap = editorForm.querySelector('[data-f-repeat-wrap]');
    const repeatField = editorForm.querySelector('[data-f-repeat]');
    const locNameField = editorForm.querySelector('[data-f-loc-name]');
    const locAddrField = editorForm.querySelector('[data-f-loc-addr]');
    const arrivalField = editorForm.querySelector('[data-f-arrival]');
    const notesField = editorForm.querySelector('[data-f-notes]');

    if (existingEv) {
      editorHeading.textContent = 'Edit Scheduled Event';
      idField.value = existingEv.id;
      titleField.value = existingEv.title || '';
      typeField.value = existingEv.eventType || 'practice';
      teamField.value = existingEv.team || defaultTeam;
      if (visField) visField.value = existingEv.visibility || 'team';
      dateField.value = existingEv.date || selectedDateIso;
      startField.value = existingEv.startTime || '';
      endField.value = existingEv.endTime || '';
      locNameField.value = existingEv.locationName || '';
      locAddrField.value = existingEv.locationAddress || '';
      arrivalField.value = existingEv.arrivalNote || '';
      notesField.value = existingEv.notes || '';
      repeatWrap?.classList.add('hidden');
      if (repeatField) repeatField.value = '1';
    } else {
      editorHeading.textContent = 'Schedule New Event';
      idField.value = '';
      typeField.value = 'practice';
      teamField.value = defaultTeam;
      if (visField) visField.value = 'team';
      dateField.value = prefillDateIso || selectedDateIso || toLocalIsoDate(new Date());
      startField.value = '17:30';
      endField.value = '19:30';
      repeatWrap?.classList.remove('hidden');
      if (repeatField) repeatField.value = '1';
    }

    editorModal.classList.remove('hidden');
  }

  // Wire Controls
  prevBtn?.addEventListener('click', () => {
    viewMonth -= 1;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear -= 1;
    }
    render();
  });

  nextBtn?.addEventListener('click', () => {
    viewMonth += 1;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear += 1;
    }
    render();
  });

  todayBtn?.addEventListener('click', () => {
    const n = new Date();
    viewYear = n.getFullYear();
    viewMonth = n.getMonth();
    selectedDateIso = toLocalIsoDate(n);
    render();
  });

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeView = btn.getAttribute('data-cal-view') || 'month';
      render();
    });
  });

  scopeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      listScope = btn.getAttribute('data-cal-scope') || 'upcoming';
      render();
    });
  });

  typeFilterSelect?.addEventListener('change', () => {
    activeTypeFilter = typeFilterSelect.value || 'all';
    render();
  });

  teamFilterSelect?.addEventListener('change', () => {
    activeTeamFilter = teamFilterSelect.value || 'all';
    render();
  });

  addBtn?.addEventListener('click', () => openEditorModal(null, selectedDateIso));
  addSelectedBtn?.addEventListener('click', () => openEditorModal(null, selectedDateIso));

  containerEl.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-cal-open-event]');
    if (openBtn) {
      e.stopPropagation();
      openDetailModal(openBtn.getAttribute('data-cal-open-event'));
      return;
    }

    const editBtn = e.target.closest('[data-cal-edit-event]');
    if (editBtn) {
      e.stopPropagation();
      const ev = allEvents.find((x) => x.id === editBtn.getAttribute('data-cal-edit-event'));
      if (ev) openEditorModal(ev);
      return;
    }

    const quickAdd = e.target.closest('[data-cal-quick-add]');
    if (quickAdd) {
      e.stopPropagation();
      const dt = quickAdd.getAttribute('data-cal-quick-add');
      selectedDateIso = dt;
      render();
      openEditorModal(null, dt);
      return;
    }

    const dayCell = e.target.closest('[data-cal-day]');
    if (dayCell) {
      const dt = dayCell.getAttribute('data-cal-day');
      if (dt) {
        selectedDateIso = dt;
        const [y, m] = dt.split('-').map(Number);
        if (y && m) {
          viewYear = y;
          viewMonth = m - 1;
        }
        render();
      }
    }
  });

  detailClose?.addEventListener('click', () => detailModal?.classList.add('hidden'));
  detailModal?.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.classList.add('hidden');
  });

  detailActions?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-cal-modal-edit]');
    const delBtn = e.target.closest('[data-cal-modal-delete]');

    if (editBtn) {
      const ev = allEvents.find((x) => x.id === editBtn.getAttribute('data-cal-modal-edit'));
      detailModal?.classList.add('hidden');
      if (ev) openEditorModal(ev);
      return;
    }

    if (delBtn && onDeleteEvent) {
      const ev = allEvents.find((x) => x.id === delBtn.getAttribute('data-cal-modal-delete'));
      if (!ev) return;
      if (!confirm(`Delete "${ev.title}" on ${ev.date}?`)) return;
      try {
        await onDeleteEvent(ev);
        detailModal?.classList.add('hidden');
      } catch (err) {
        alert('Could not delete event: ' + err.message);
      }
    }
  });

  editorClose?.addEventListener('click', () => editorModal?.classList.add('hidden'));
  editorCancel?.addEventListener('click', () => editorModal?.classList.add('hidden'));

  editorForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!onSaveEvent) return;

    const existingId = editorForm.querySelector('[data-f-id]')?.value || '';
    const payload = {
      title: (editorForm.querySelector('[data-f-title]')?.value || '').trim(),
      eventType: editorForm.querySelector('[data-f-type]')?.value || 'practice',
      team: (editorForm.querySelector('[data-f-team]')?.value || defaultTeam).trim() || defaultTeam,
      visibility: editorForm.querySelector('[data-f-visibility]')?.value || 'team',
      date: editorForm.querySelector('[data-f-date]')?.value || selectedDateIso,
      startTime: editorForm.querySelector('[data-f-start]')?.value || '',
      endTime: editorForm.querySelector('[data-f-end]')?.value || '',
      locationName: (editorForm.querySelector('[data-f-loc-name]')?.value || '').trim(),
      locationAddress: (editorForm.querySelector('[data-f-loc-addr]')?.value || '').trim(),
      arrivalNote: (editorForm.querySelector('[data-f-arrival]')?.value || '').trim(),
      notes: (editorForm.querySelector('[data-f-notes]')?.value || '').trim()
    };

    const repeatWeeks = existingId
      ? 1
      : Math.max(1, parseInt(editorForm.querySelector('[data-f-repeat]')?.value || '1', 10));

    if (!payload.title || !payload.date) return;

    if (editorSubmit) {
      editorSubmit.disabled = true;
      editorSubmit.textContent = 'Saving...';
    }

    try {
      await onSaveEvent(payload, existingId, repeatWeeks);
      selectedDateIso = payload.date;
      const [y, m] = payload.date.split('-').map(Number);
      if (y && m) {
        viewYear = y;
        viewMonth = m - 1;
      }
      editorModal?.classList.add('hidden');
    } catch (err) {
      alert('Failed to save event: ' + err.message);
    } finally {
      if (editorSubmit) {
        editorSubmit.disabled = false;
        editorSubmit.textContent = 'Save to Schedule';
      }
    }
  });

  render();

  return {
    setEvents(eventsArray) {
      allEvents = Array.isArray(eventsArray) ? eventsArray : [];
      populateTeamFilterOptions();
      render();
    },
    setDefaultTeam(newTeam) {
      if (!allowAnyTeam && editorForm) {
        const tf = editorForm.querySelector('[data-f-team]');
        if (tf) tf.value = newTeam;
      }
    }
  };
}
