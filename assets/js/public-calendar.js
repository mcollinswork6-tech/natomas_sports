// Public Website Schedule & Calendar Controller (calendar.html)
import {
  db,
  collection,
  query,
  where,
  onSnapshot
} from './firebase-config.js';

import { createCalendarWidget } from './calendar-shared.js';

document.addEventListener('DOMContentLoaded', () => {
  const mountEl = document.getElementById('public-calendar-mount');
  const loadingEl = document.getElementById('public-calendar-loading');
  if (!mountEl) return;

  const widget = createCalendarWidget(mountEl, {
    role: 'public',
    defaultView: 'month',
    canManage: false
  });

  const q = query(collection(db, 'schedule_events'), where('visibility', '==', 'public'));
  onSnapshot(
    q,
    (snap) => {
      loadingEl?.classList.add('hidden');
      mountEl.classList.remove('hidden');
      const events = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      widget?.setEvents(events);
    },
    (err) => {
      console.warn('Public calendar load error:', err);
      loadingEl?.classList.add('hidden');
      mountEl.classList.remove('hidden');
    }
  );
});
