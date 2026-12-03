// Family & Players Portal Controller (portal.html)
import {
  db,
  auth,
  storage,
  getStaffProfile,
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
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from './firebase-config.js';

import {
  PACKET_SLOTS,
  escapeHtml,
  getAgreementBodyHtml,
  openPrintableWaiverWindow
} from './packet-templates.js';

import {
  createCalendarWidget,
  toLocalIsoDate,
  formatTime12h
} from './calendar-shared.js';

// Views
const authView = document.getElementById('portal-auth-view');
const verifyView = document.getElementById('portal-verify-view');
const unlistedView = document.getElementById('portal-unlisted-view');
const dashboardView = document.getElementById('portal-dashboard-view');

const verifyEmailDisplay = document.getElementById('verify-email-display');
const verifyStatusMsg = document.getElementById('verify-status-msg');
const verifyRefreshBtn = document.getElementById('verify-refresh-btn');
const verifyResendBtn = document.getElementById('verify-resend-btn');
const verifySignoutBtn = document.getElementById('verify-signout-btn');

// Auth Controls
const modeSigninBtn = document.getElementById('auth-mode-signin');
const modeRegisterBtn = document.getElementById('auth-mode-register');
const authMsgEl = document.getElementById('portal-auth-msg');
const authForm = document.getElementById('portal-auth-form');
const emailInput = document.getElementById('portal-email');
const passwordInput = document.getElementById('portal-password');
const passwordLabel = document.getElementById('portal-password-label');
const forgotBtn = document.getElementById('portal-forgot-btn');
const submitBtn = document.getElementById('portal-submit-btn');
const googleBtn = document.getElementById('portal-google-btn');

const unlistedEmailEl = document.getElementById('unlisted-email');
const staffShortcutBox = document.getElementById('staff-shortcut-box');
const staffShortcutLabel = document.getElementById('staff-shortcut-label');
const staffShortcutLink = document.getElementById('staff-shortcut-link');
const unlistedSignoutBtn = document.getElementById('unlisted-signout-btn');
const signoutBtn = document.getElementById('portal-signout-btn');
const userEmailHeader = document.getElementById('portal-user-email');
const adminHeaderLink = document.getElementById('portal-admin-link');

// Dashboard Elements
const siblingBar = document.getElementById('sibling-switcher-bar');
const siblingBtnsEl = document.getElementById('sibling-buttons');
const portalPlayerAvatar = document.getElementById('portal-player-avatar');
const portalPhotoInput = document.getElementById('portal-photo-input');
const portalPhotoBtnLabel = document.getElementById('portal-photo-btn-label');
const playerTeamBadge = document.getElementById('player-team-badge');
const playerJerseyBadge = document.getElementById('player-jersey-badge');
const playerDisplayName = document.getElementById('player-display-name');
const playerParentLine = document.getElementById('player-parent-line');
const playerProgressCount = document.getElementById('player-progress-count');
const playerDobDisplay = document.getElementById('player-dob-display');
const playerUniformStatus = document.getElementById('player-uniform-status');
const playerNextEventDisplay = document.getElementById('player-next-event-display');
const portalCalendarMount = document.getElementById('portal-calendar-mount');
const paymentStatusBadge = document.getElementById('payment-status-badge');
const paymentActionsArea = document.getElementById('payment-actions-area');

const rosterDocsList = document.getElementById('roster-docs-list');
const checklistGrid = document.getElementById('checklist-grid');
const customDocForm = document.getElementById('custom-doc-form');
const customDocTitleInput = document.getElementById('custom-doc-title');
const customDocFileInput = document.getElementById('custom-doc-file');
const customDocsList = document.getElementById('custom-docs-list');

// Uniform Form Elements
const uniformForm = document.getElementById('uniform-order-form');
const uniformSavedBadge = document.getElementById('uniform-saved-badge');
const uniformSaveMsg = document.getElementById('uniform-save-msg');
const uniJerseySize = document.getElementById('uni-jersey-size');
const uniHatInches = document.getElementById('uni-hat-inches');
const uniLastName = document.getElementById('uni-last-name');
const uniNum1 = document.getElementById('uni-num-1');
const uniNum2 = document.getElementById('uni-num-2');
const uniBlackPants = document.getElementById('uni-black-pants');
const uniBlackSize = document.getElementById('uni-black-size');
const uniWhitePants = document.getElementById('uni-white-pants');
const uniWhiteSize = document.getElementById('uni-white-size');
const uniNoPants = document.getElementById('uni-no-pants');

// E-Sign Modal Elements
const esignModal = document.getElementById('esign-modal');
const esignModalTitle = document.getElementById('esign-modal-title');
const esignModalClose = document.getElementById('esign-modal-close');
const esignCancelBtn = document.getElementById('esign-cancel-btn');
const esignForm = document.getElementById('esign-form');
const esignDynamicFields = document.getElementById('esign-dynamic-fields');
const esignAgreementBody = document.getElementById('esign-agreement-body');
const esignPlayerSigBlock = document.getElementById('esign-player-sig-block');
const esignPlayerSigInput = document.getElementById('esign-player-sig');
const esignParentSigInput = document.getElementById('esign-parent-sig');
const esignCanvas = document.getElementById('esign-canvas');
const esignClearCanvasBtn = document.getElementById('esign-clear-canvas');
const esignConsentCheck = document.getElementById('esign-consent-check');
const esignSubmitBtn = document.getElementById('esign-submit-btn');

// Preview Modal Elements
const previewModal = document.getElementById('portal-preview-modal');
const previewTitle = document.getElementById('portal-preview-title');
const previewDownload = document.getElementById('portal-preview-download');
const previewClose = document.getElementById('portal-preview-close');
const previewBody = document.getElementById('portal-preview-body');

// State
let authMode = 'signin';
let currentUser = null;
let isStaffUser = false;
let linkedPlayers = [];
let activePlayer = null;
let playerDocsMap = {}; // slotKey -> docData
let customDocs = [];
let rosterOrgDocs = [];
let portalTeamEvents = [];
let portalPublicEvents = [];
let unsubPortalTeamEvents = null;
let unsubPortalPublicEvents = null;
let portalCalendarWidget = null;
let paymentSettings = { cloverPaymentUrl: '', showVenmo: true, venmoHandle: '@Natomas_Sports' };
let activeEsignSlotKey = null;
let canvasHasStrokes = false;

function showAuthMsg(text, isError = true) {
  authMsgEl.textContent = text;
  authMsgEl.className = isError
    ? 'p-3.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-semibold'
    : 'p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-semibold';
  authMsgEl.classList.remove('hidden');
}

function hideAuthMsg() {
  authMsgEl.classList.add('hidden');
}

function setAuthMode(mode) {
  authMode = mode;
  hideAuthMsg();
  if (mode === 'signin') {
    modeSigninBtn.className = 'py-2 rounded-lg text-xs font-black uppercase tracking-wider bg-[#17243B] text-[#67DDF2] transition-all';
    modeRegisterBtn.className = 'py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-all';
    passwordLabel.textContent = 'Password';
    submitBtn.textContent = 'Sign In to Player Portal';
    forgotBtn.classList.remove('hidden');
  } else {
    modeRegisterBtn.className = 'py-2 rounded-lg text-xs font-black uppercase tracking-wider bg-[#17243B] text-[#B7F52A] transition-all';
    modeSigninBtn.className = 'py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white transition-all';
    passwordLabel.textContent = 'Create Password (6+ characters)';
    submitBtn.textContent = 'Create Account & Open Portal';
    forgotBtn.classList.add('hidden');
  }
}

modeSigninBtn?.addEventListener('click', () => setAuthMode('signin'));
modeRegisterBtn?.addEventListener('click', () => setAuthMode('register'));

authForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAuthMsg();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) return;

  submitBtn.disabled = true;
  const origLabel = submitBtn.textContent;
  submitBtn.textContent = 'Authenticating...';

  try {
    if (authMode === 'signin') {
      await signInWithEmailAndPassword(auth, email, password);
    } else {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (cred?.user && !cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
        } catch (vErr) {
          console.warn('Could not auto-send verification email:', vErr);
        }
      }
    }
  } catch (err) {
    const code = err.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
      showAuthMsg('Invalid email or password. First time here? Click "First-Time Setup" above or "Continue with Google".');
    } else if (code === 'auth/email-already-in-use') {
      showAuthMsg('An account already exists for this email. Switch to "Sign In" or click "Forgot password?".');
    } else if (code === 'auth/weak-password') {
      showAuthMsg('Password must be at least 6 characters long.');
    } else if (code === 'auth/operation-not-allowed') {
      showAuthMsg('Email/Password sign-up is currently disabled in Firebase Console (Authentication > Sign-in method > Email/Password).');
    } else {
      showAuthMsg(err.message || 'Authentication failed. Please try again.');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = origLabel;
  }
});

forgotBtn?.addEventListener('click', async () => {
  const email = emailInput.value.trim();
  if (!email) {
    showAuthMsg('Enter your email address above first, then click "Forgot password?".');
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showAuthMsg(`Password reset email sent to ${email}. Check your inbox!`, false);
  } catch (err) {
    showAuthMsg('Could not send reset email. Make sure your email is typed accurately.');
  }
});

googleBtn?.addEventListener('click', async () => {
  hideAuthMsg();
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code !== 'auth/popup-closed-by-user') {
      showAuthMsg('Google sign-in could not complete. Please try again.');
    }
  }
});

[signoutBtn, unlistedSignoutBtn, verifySignoutBtn].forEach((btn) => {
  btn?.addEventListener('click', async () => {
    await signOut(auth);
  });
});

function showVerifyMsg(text, isError = false) {
  if (!verifyStatusMsg) return;
  verifyStatusMsg.textContent = text;
  verifyStatusMsg.className = isError
    ? 'p-3 rounded-xl bg-amber-950/70 border border-amber-500/40 text-amber-200 text-xs font-semibold'
    : 'p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-semibold';
  verifyStatusMsg.classList.remove('hidden');
}

verifyResendBtn?.addEventListener('click', async () => {
  if (!currentUser) return;
  try {
    await sendEmailVerification(currentUser);
    showVerifyMsg(`Sent a fresh verification link to ${currentUser.email}!`, false);
  } catch (err) {
    showVerifyMsg('Please wait a moment before requesting another email.', true);
  }
});

async function isCoachApprovedParentLogin(emailLower) {
  if (!emailLower) return false;
  try {
    const snap = await getDoc(doc(db, 'roster_emails', emailLower));
    return snap.exists() && snap.data()?.coachApproved === true;
  } catch (_) {
    return false;
  }
}

verifyRefreshBtn?.addEventListener('click', async () => {
  if (!currentUser) return;
  verifyRefreshBtn.disabled = true;
  verifyRefreshBtn.textContent = 'Checking Verification...';
  try {
    await currentUser.reload();
    const emailLower = (auth.currentUser?.email || '').toLowerCase().trim();
    const coachApproved = await isCoachApprovedParentLogin(emailLower);

    if (!auth.currentUser?.emailVerified && !coachApproved) {
      showVerifyMsg('Not verified yet — click the link in your email (check Spam/Bulk), or ask your coach to tap "Approve Parent Login" in Admin.', true);
      return;
    }
    if (auth.currentUser?.emailVerified) {
      await auth.currentUser.getIdToken(true);
    }
    await bootstrapAuthenticatedUser(auth.currentUser);
  } catch (err) {
    showVerifyMsg('Could not check status. Please try signing in again.', true);
  } finally {
    verifyRefreshBtn.disabled = false;
    verifyRefreshBtn.textContent = 'I Verified My Email — Open Portal →';
  }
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

// ==========================================
// AUTH STATE & PORTAL BOOTSTRAP
// ==========================================
function stopPortalScheduleSubscriptions() {
  if (unsubPortalTeamEvents) {
    unsubPortalTeamEvents();
    unsubPortalTeamEvents = null;
  }
  if (unsubPortalPublicEvents) {
    unsubPortalPublicEvents();
    unsubPortalPublicEvents = null;
  }
}

function eventMatchesActivePlayer(ev) {
  if (!ev) return false;
  if (ev.visibility === 'public') return true;
  const playerTeam = activePlayer?.team || activePlayer?.division || 'Bad Hops 11U';
  if (!ev.team || ev.team === 'All NSA' || ev.team === 'All NSA Teams' || ev.team === playerTeam) return true;
  if (
    playerTeam.includes('11U') &&
    ['Bad Hops 11U', 'Bad Hops 11U Travel Baseball'].includes(ev.team)
  ) {
    return true;
  }
  return false;
}

function refreshPortalCalendarAndNextBanner() {
  const map = new Map();
  portalPublicEvents.forEach((e) => map.set(e.id, e));
  portalTeamEvents.forEach((e) => {
    if (eventMatchesActivePlayer(e)) map.set(e.id, e);
  });

  const combined = Array.from(map.values()).sort((a, b) =>
    `${a.date || ''}T${a.startTime || '00:00'}`.localeCompare(`${b.date || ''}T${b.startTime || '00:00'}`)
  );

  if (portalCalendarMount && !portalCalendarWidget) {
    portalCalendarWidget = createCalendarWidget(portalCalendarMount, {
      role: 'parent',
      defaultView: 'month',
      canManage: false
    });
  }
  portalCalendarWidget?.setEvents(combined);

  if (playerNextEventDisplay) {
    const todayIso = toLocalIsoDate(new Date());
    const nextEv = combined.find((e) => (e.date || '') >= todayIso);
    if (nextEv) {
      const [y, m, d] = String(nextEv.date).split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const shortDate = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      const shortTime = nextEv.startTime ? ` • ${formatTime12h(nextEv.startTime)}` : '';
      playerNextEventDisplay.textContent = `${shortDate}${shortTime} — ${nextEv.title}`;
    } else {
      playerNextEventDisplay.textContent = 'View Team Calendar ↓';
    }
  }
}

function startPortalScheduleSubscriptions() {
  stopPortalScheduleSubscriptions();
  unsubPortalTeamEvents = onSnapshot(
    query(collection(db, 'schedule_events'), where('visibility', '==', 'team')),
    (snap) => {
      portalTeamEvents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      refreshPortalCalendarAndNextBanner();
    },
    (err) => console.warn('Portal team schedule error:', err)
  );
  unsubPortalPublicEvents = onSnapshot(
    query(collection(db, 'schedule_events'), where('visibility', '==', 'public')),
    (snap) => {
      portalPublicEvents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      refreshPortalCalendarAndNextBanner();
    },
    (err) => console.warn('Portal public schedule error:', err)
  );
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) {
    stopPortalScheduleSubscriptions();
    authView.classList.remove('hidden');
    verifyView?.classList.add('hidden');
    unlistedView.classList.add('hidden');
    dashboardView.classList.add('hidden');
    return;
  }
  await bootstrapAuthenticatedUser(user);
});

async function bootstrapAuthenticatedUser(user) {
  currentUser = user;
  const normalizedEmail = (user.email || '').toLowerCase().trim();

  // Enforce verified email OR coach-approved parent override before loading any player data
  if (!user.emailVerified) {
    const coachApproved = await isCoachApprovedParentLogin(normalizedEmail);
    if (!coachApproved) {
      authView.classList.add('hidden');
      unlistedView.classList.add('hidden');
      dashboardView.classList.add('hidden');
      if (verifyEmailDisplay) verifyEmailDisplay.textContent = user.email || '';
      verifyStatusMsg?.classList.add('hidden');
      verifyView?.classList.remove('hidden');
      return;
    }
  }

  verifyView?.classList.add('hidden');

  userEmailHeader.textContent = user.email || '';
  const staffProfile = await getStaffProfile(user);
  isStaffUser = staffProfile.authorized;

  if (staffProfile.isOrgAdmin) {
    adminHeaderLink.href = 'admin';
    adminHeaderLink.innerHTML = '🛡️ Admin Portal &rarr;';
    adminHeaderLink.classList.remove('hidden');
  } else if (staffProfile.isCoach) {
    adminHeaderLink.href = 'coaches';
    adminHeaderLink.innerHTML = '⚾ Coaches Portal &rarr;';
    adminHeaderLink.classList.remove('hidden');
  } else {
    adminHeaderLink.classList.add('hidden');
  }

  // Query players linked to this parent email (primary parentEmail OR portalEmails array)
  try {
    const [primarySnap, multiSnap] = await Promise.all([
      getDocs(query(collection(db, 'players'), where('parentEmail', '==', normalizedEmail))),
      getDocs(query(collection(db, 'players'), where('portalEmails', 'array-contains', normalizedEmail)))
    ]);
    const mergedMap = new Map();
    primarySnap.docs.forEach((d) => mergedMap.set(d.id, { id: d.id, ...d.data() }));
    multiSnap.docs.forEach((d) => mergedMap.set(d.id, { id: d.id, ...d.data() }));
    linkedPlayers = Array.from(mergedMap.values());

    // Only Association Admins can preview all rostered family profiles when no personal child is linked
    if (linkedPlayers.length === 0 && staffProfile.isOrgAdmin) {
      const allSnap = await getDocs(collection(db, 'players'));
      linkedPlayers = allSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
  } catch (err) {
    console.warn('Error loading players:', err);
    linkedPlayers = [];
  }

  if (linkedPlayers.length === 0) {
    authView.classList.add('hidden');
    dashboardView.classList.add('hidden');
    unlistedEmailEl.textContent = user.email || '';
    if (staffProfile.isOrgAdmin) {
      if (staffShortcutLabel) staffShortcutLabel.textContent = 'Association Admin Account Detected';
      if (staffShortcutLink) {
        staffShortcutLink.href = 'admin';
        staffShortcutLink.innerHTML = '🛡️ Open Association Admin Portal &rarr;';
      }
      staffShortcutBox.classList.remove('hidden');
    } else if (staffProfile.isCoach) {
      if (staffShortcutLabel) staffShortcutLabel.textContent = 'Coach Account Detected';
      if (staffShortcutLink) {
        staffShortcutLink.href = 'coaches';
        staffShortcutLink.innerHTML = '⚾ Open Coaches &amp; Field Portal &rarr;';
      }
      staffShortcutBox.classList.remove('hidden');
    } else {
      staffShortcutBox.classList.add('hidden');
    }
    unlistedView.classList.remove('hidden');
    return;
  }

  // Load Payment Settings & Roster Documents in parallel
  await Promise.all([loadPaymentSettings(), loadRosterDocuments()]);
  startPortalScheduleSubscriptions();

  authView.classList.add('hidden');
  unlistedView.classList.add('hidden');
  dashboardView.classList.remove('hidden');

  renderSiblingSwitcher();
  await selectActivePlayer(linkedPlayers[0].id);
};

async function loadPaymentSettings() {
  try {
    const snap = await getDoc(doc(db, 'portal_settings', 'payment'));
    if (snap.exists()) {
      paymentSettings = { ...paymentSettings, ...snap.data() };
    }
  } catch (err) {
    // Use defaults if not yet created
  }
}

async function loadRosterDocuments() {
  try {
    const q = query(collection(db, 'org_documents'), where('visibility', '==', 'roster'));
    const snap = await getDocs(q);
    rosterOrgDocs = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (err) {
    rosterOrgDocs = [];
  }
  renderRosterDocuments();
}

function renderRosterDocuments() {
  if (rosterOrgDocs.length === 0) {
    rosterDocsList.innerHTML = `
      <div class="col-span-full p-5 rounded-2xl bg-[#151821] border border-slate-800 text-xs text-slate-400">
        No team handouts uploaded yet. Coaches will post practice schedules, tournament packets, and CDC safety handouts here.
      </div>
    `;
    return;
  }

  rosterDocsList.innerHTML = rosterOrgDocs
    .map(
      (item) => `
      <div class="p-4 rounded-2xl bg-[#151821] border border-slate-800 flex flex-col justify-between gap-3">
        <div>
          <span class="text-[10px] font-black uppercase tracking-wider text-[#67DDF2]">${escapeHtml(item.category || 'Team Packet')}</span>
          <h4 class="font-heading text-sm font-black text-white mt-0.5">${escapeHtml(item.title || item.fileName)}</h4>
          ${item.description ? `<p class="text-[11px] text-slate-400 mt-1 leading-relaxed">${escapeHtml(item.description)}</p>` : ''}
        </div>
        <div class="flex items-center gap-2 pt-2 border-t border-slate-800/80">
          <button type="button" data-roster-preview="${escapeHtml(item.id)}"
            class="flex-1 py-2 px-3 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] text-[11px] font-black uppercase tracking-wider">
            Preview
          </button>
          <button type="button" data-roster-download="${escapeHtml(item.id)}"
            class="flex-1 py-2 px-3 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-[11px] font-black uppercase tracking-wider">
            Download
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

rosterDocsList?.addEventListener('click', async (e) => {
  const prevBtn = e.target.closest('[data-roster-preview]');
  const dlBtn = e.target.closest('[data-roster-download]');
  const docId = prevBtn?.getAttribute('data-roster-preview') || dlBtn?.getAttribute('data-roster-download');
  if (!docId) return;

  const item = rosterOrgDocs.find((d) => d.id === docId);
  if (!item) return;

  try {
    const url = item.downloadUrl || (await getDownloadURL(ref(storage, item.storagePath)));
    item.downloadUrl = url;
    if (prevBtn) {
      openPreviewModal(item.title || item.fileName, url, item.mimeType || item.fileName);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  } catch (err) {
    alert('Unable to load document right now.');
  }
});

function renderSiblingSwitcher() {
  if (linkedPlayers.length <= 1) {
    siblingBar.classList.add('hidden');
    return;
  }
  siblingBar.classList.remove('hidden');
  siblingBtnsEl.innerHTML = linkedPlayers
    .map((p) => {
      const isSelected = activePlayer && p.id === activePlayer.id;
      const cls = isSelected
        ? 'px-4 py-2 rounded-xl bg-[#B7F52A] text-[#111317] text-xs font-black uppercase tracking-wider'
        : 'px-4 py-2 rounded-xl bg-[#17243B] text-slate-300 hover:text-white border border-slate-700 text-xs font-bold uppercase tracking-wider';
      return `<button type="button" data-select-player="${escapeHtml(p.id)}" class="${cls}">${escapeHtml(p.playerName)}</button>`;
    })
    .join('');
}

siblingBtnsEl?.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-select-player]');
  if (!btn) return;
  await selectActivePlayer(btn.getAttribute('data-select-player'));
});

async function selectActivePlayer(playerId) {
  activePlayer = linkedPlayers.find((p) => p.id === playerId) || linkedPlayers[0];
  if (!activePlayer) return;

  renderSiblingSwitcher();
  await loadPlayerDocuments(activePlayer.id);
  renderPlayerHeaderAndPayment();
  refreshPortalCalendarAndNextBanner();
  populateUniformForm();
  renderChecklist();
  renderCustomDocs();
}

async function loadPlayerDocuments(playerId) {
  playerDocsMap = {};
  customDocs = [];
  try {
    const snap = await getDocs(collection(db, 'players', playerId, 'documents'));
    snap.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() };
      if (data.category === 'custom') {
        customDocs.push(data);
      } else {
        playerDocsMap[data.slotKey || d.id] = data;
      }
    });
    customDocs.sort((a, b) => {
      const ta = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : 0;
      const tb = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : 0;
      return tb - ta;
    });
  } catch (err) {
    console.warn('Error loading player documents:', err);
  }
}

function computeProgressSummary() {
  const requiredSlots = PACKET_SLOTS.filter((s) => s.required);
  let doneCount = 0;
  let pendingReviewCount = 0;
  const slotStatuses = {};

  PACKET_SLOTS.forEach((slot) => {
    const docEntry = playerDocsMap[slot.key];
    const st = docEntry?.status || 'missing';
    slotStatuses[slot.key] = st;
    if (slot.required && (st === 'completed' || st === 'verified' || st === 'pending_review')) {
      doneCount += 1;
    }
    if (st === 'pending_review') {
      pendingReviewCount += 1;
    }
  });

  return {
    doneCount,
    totalRequired: requiredSlots.length,
    pendingReviewCount,
    slotStatuses
  };
}

async function syncPlayerDocSummary() {
  if (!activePlayer) return;
  const summary = computeProgressSummary();
  try {
    await updateDoc(doc(db, 'players', activePlayer.id), {
      docSummary: {
        ...summary.slotStatuses,
        completedCount: summary.doneCount,
        totalRequired: summary.totalRequired,
        pendingReviewCount: summary.pendingReviewCount
      },
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('Could not update docSummary rollup:', err);
  }
}

const avatarUrlCache = {};

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '⚾';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

async function compressPlayerPhoto(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const size = 600;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        'image/jpeg',
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

async function renderPortalPlayerAvatar() {
  if (!portalPlayerAvatar || !activePlayer) return;
  const initials = getInitials(activePlayer.playerName);
  const path = activePlayer.photoStoragePath;

  if (!path) {
    portalPlayerAvatar.innerHTML = escapeHtml(initials);
    if (portalPhotoBtnLabel) portalPhotoBtnLabel.textContent = '📷 Add Photo';
    return;
  }

  if (portalPhotoBtnLabel) portalPhotoBtnLabel.textContent = '📷 Change Photo';
  try {
    const url = avatarUrlCache[path] || (await getDownloadURL(ref(storage, path)));
    avatarUrlCache[path] = url;
    portalPlayerAvatar.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(activePlayer.playerName)}" class="w-full h-full object-cover">`;
  } catch (_) {
    portalPlayerAvatar.innerHTML = escapeHtml(initials);
  }
}

portalPhotoInput?.addEventListener('change', async () => {
  const file = portalPhotoInput.files?.[0];
  if (!file || !activePlayer) return;
  if (!file.type.startsWith('image/')) {
    alert('Please select an image file (JPG, PNG, HEIC, WEBP).');
    portalPhotoInput.value = '';
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    alert('Image exceeds 15 MB limit.');
    portalPhotoInput.value = '';
    return;
  }

  if (portalPhotoBtnLabel) portalPhotoBtnLabel.textContent = 'Uploading...';
  try {
    const processed = await compressPlayerPhoto(file);
    const contentType = processed.type || 'image/jpeg';
    const ext = contentType.includes('png') ? 'png' : 'jpg';
    const newPath = `player_documents/${activePlayer.id}/avatar_${Date.now()}.${ext}`;
    await uploadBytes(ref(storage, newPath), processed, { contentType });

    const oldPath = activePlayer.photoStoragePath;
    await updateDoc(doc(db, 'players', activePlayer.id), {
      photoStoragePath: newPath,
      updatedAt: serverTimestamp()
    });

    if (oldPath && oldPath !== newPath) {
      try {
        await deleteObject(ref(storage, oldPath));
      } catch (_) {}
    }

    activePlayer.photoStoragePath = newPath;
    portalPhotoInput.value = '';
    await renderPortalPlayerAvatar();
  } catch (err) {
    console.error('Photo upload error:', err);
    alert('Could not upload photo: ' + err.message);
    if (portalPhotoBtnLabel) portalPhotoBtnLabel.textContent = activePlayer.photoStoragePath ? '📷 Change Photo' : '📷 Add Photo';
  }
});

function renderPlayerHeaderAndPayment() {
  if (!activePlayer) return;
  renderPortalPlayerAvatar();
  playerTeamBadge.textContent = activePlayer.team || activePlayer.division || 'Bad Hops 11U';
  playerJerseyBadge.textContent = activePlayer.assignedJerseyNumber
    ? `Jersey #${activePlayer.assignedJerseyNumber}`
    : 'Jersey # TBD';
  playerDisplayName.textContent = activePlayer.playerName || 'Athlete';
  const allEmails = [
    activePlayer.parentEmail,
    ...(Array.isArray(activePlayer.additionalEmails) ? activePlayer.additionalEmails : [])
  ]
    .map((em) => (em || '').trim())
    .filter((em, idx, arr) => em && arr.indexOf(em) === idx);
  playerParentLine.textContent = `Parent / Guardian: ${activePlayer.parentName || ''}${allEmails.length ? ` • ${allEmails.join(', ')}` : ''}`;
  playerDobDisplay.textContent = activePlayer.dob || '—';

  const summary = computeProgressSummary();
  playerProgressCount.textContent = `${summary.doneCount} / ${summary.totalRequired}`;

  if (activePlayer.uniformSubmitted && activePlayer.uniformOrder?.jerseySize) {
    playerUniformStatus.textContent = `Submitted (${activePlayer.uniformOrder.jerseySize})`;
    playerUniformStatus.className = 'text-[#B7F52A] font-bold mt-0.5 block';
  } else {
    playerUniformStatus.textContent = 'Due Dec 9';
    playerUniformStatus.className = 'text-amber-300 font-bold mt-0.5 block';
  }

  // Payment Status & Clover / Venmo Actions
  const pStatus = activePlayer.paymentStatus || 'unpaid';
  if (pStatus === 'paid_clover' || pStatus === 'paid_venmo' || pStatus === 'paid') {
    const viaLabel = pStatus === 'paid_clover' ? 'Paid via Clover ✓' : pStatus === 'paid_venmo' ? 'Paid via Venmo ✓' : 'Paid ✓';
    paymentStatusBadge.textContent = viaLabel;
    paymentStatusBadge.className =
      'px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
    paymentActionsArea.innerHTML = `
      <div class="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 font-semibold">
        ✓ Your $200 registration payment has been recorded. Thank you!
      </div>
    `;
  } else if (pStatus === 'payment_plan') {
    paymentStatusBadge.textContent = 'Payment Plan Active';
    paymentStatusBadge.className =
      'px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-[#67DDF2]/15 text-[#67DDF2] border border-[#67DDF2]/30';
    paymentActionsArea.innerHTML = renderPaymentButtonsHtml();
  } else {
    paymentStatusBadge.textContent = '$200 Reg Due';
    paymentStatusBadge.className =
      'px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30';
    paymentActionsArea.innerHTML = renderPaymentButtonsHtml();
  }
}

function renderPaymentButtonsHtml() {
  const blocks = [];
  if (paymentSettings.cloverPaymentUrl) {
    blocks.push(`
      <a href="${escapeHtml(paymentSettings.cloverPaymentUrl)}" target="_blank" rel="noopener noreferrer"
        class="block w-full text-center py-3 px-4 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-xs font-black uppercase tracking-wider transition-colors shadow-[0_0_16px_rgba(183,245,42,0.25)]">
        Pay Securely with Clover &rarr;
      </a>
    `);
  }
  if (paymentSettings.showVenmo !== false) {
    const handle = paymentSettings.venmoHandle || '@Natomas_Sports';
    blocks.push(`
      <div class="p-3 rounded-xl bg-[#151821] border border-slate-800 text-xs text-slate-300 space-y-1">
        <div class="flex items-center justify-between">
          <span class="font-bold text-white">Venmo Option:</span>
          <span class="font-black text-[#67DDF2]">${escapeHtml(handle)}</span>
        </div>
        <p class="text-[11px] text-slate-400">Include "${escapeHtml(activePlayer?.playerName || 'Player Name')} – Bad Hops registration" in note.</p>
      </div>
    `);
  }
  if (blocks.length === 0) {
    blocks.push(`<p class="text-xs text-slate-400">Online Clover checkout link will appear here once enabled by team administration.</p>`);
  }
  return blocks.join('');
}

// ==========================================
// CHECKLIST RENDERING & ACTIONS
// ==========================================
function getStatusBadgeHtml(status, required) {
  switch (status) {
    case 'completed':
      return `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Signed ✓</span>`;
    case 'verified':
      return `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Verified ✓</span>`;
    case 'pending_review':
      return `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#67DDF2]/15 text-[#67DDF2] border border-[#67DDF2]/30">Pending Coach Review</span>`;
    case 'needs_reupload':
      return `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-500/15 text-red-300 border border-red-500/40">Needs Re-upload</span>`;
    default:
      return required
        ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">Required</span>`
        : `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-400">Optional</span>`;
  }
}

function renderChecklist() {
  checklistGrid.innerHTML = PACKET_SLOTS.map((slot) => {
    const docEntry = playerDocsMap[slot.key];
    const status = docEntry?.status || 'missing';
    const badgeHtml = getStatusBadgeHtml(status, slot.required);

    const coachNoteHtml =
      docEntry?.coachNote && (status === 'needs_reupload' || status === 'verified')
        ? `<div class="p-3 rounded-xl ${status === 'needs_reupload'
          ? 'bg-red-950/60 border border-red-500/40 text-red-200'
          : 'bg-slate-800/80 border border-slate-700 text-slate-300'
        } text-xs">
            <strong>Coach Note:</strong> ${escapeHtml(docEntry.coachNote)}
          </div>`
        : '';

    let actionsHtml = '';
    if (slot.type === 'esign') {
      const hasUploadedScan = Boolean(docEntry?.storagePath);
      if (docEntry?.category === 'esign' && status === 'completed') {
        const signedStr = formatDate(docEntry.signedAt || docEntry.updatedAt);
        actionsHtml = `
          <div class="flex items-center justify-between text-[11px] text-slate-400 pb-2">
            <span>Signed online by ${escapeHtml(docEntry.parentSignature || '')}</span>
            <span>${escapeHtml(signedStr)}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" data-print-esign="${slot.key}"
              class="py-2.5 px-3 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-xs font-black uppercase tracking-wider">
              View / Save PDF
            </button>
            <button type="button" data-open-esign="${slot.key}"
              class="py-2.5 px-3 rounded-xl bg-[#17243B] hover:bg-[#213354] text-slate-200 border border-slate-700 text-xs font-bold uppercase tracking-wider">
              Update Form
            </button>
          </div>
        `;
      } else if (hasUploadedScan) {
        actionsHtml = `
          <div class="flex items-center justify-between text-[11px] text-slate-400 pb-2 truncate">
            <span class="truncate pr-2">📄 ${escapeHtml(docEntry.fileName || 'Uploaded signed copy')}</span>
            <span>${escapeHtml(formatBytes(docEntry.fileSize))}</span>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <button type="button" data-preview-slot="${slot.key}"
              class="py-2.5 px-2.5 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-[11px] font-black uppercase tracking-wider">
              View / Save
            </button>
            <label class="py-2.5 px-2.5 rounded-xl bg-[#17243B] hover:bg-[#213354] text-slate-200 border border-slate-700 text-[11px] font-bold uppercase tracking-wider text-center cursor-pointer">
              <span>Replace File</span>
              <input type="file" data-upload-slot="${slot.key}" accept=".pdf,image/*" class="hidden">
            </label>
            <button type="button" data-open-esign="${slot.key}"
              class="py-2.5 px-2.5 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] border border-[#67DDF2]/30 text-[11px] font-bold uppercase tracking-wider">
              Sign Online
            </button>
          </div>
        `;
      } else if (docEntry?.category === 'paper_on_file') {
        actionsHtml = `
          <div class="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 font-semibold text-center">
            ✓ Signed paper copy verified on file with team manager
          </div>
        `;
      } else {
        actionsHtml = `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button type="button" data-open-esign="${slot.key}"
              class="py-3 px-3.5 rounded-xl bg-[#67DDF2] hover:bg-[#52d0e7] text-[#111317] text-xs font-black uppercase tracking-wider transition-colors">
              Sign Online &rarr;
            </button>
            <label class="py-3 px-3.5 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#B7F52A] border border-[#B7F52A]/40 text-xs font-black uppercase tracking-wider text-center cursor-pointer transition-colors flex items-center justify-center">
              <span>+ Add PDF / Photo</span>
              <input type="file" data-upload-slot="${slot.key}" accept=".pdf,image/*" class="hidden">
            </label>
          </div>
        `;
      }
    } else {
      // File Upload Slot
      const hasFile = Boolean(docEntry?.storagePath);
      actionsHtml = `
        ${hasFile
          ? `<div class="flex items-center justify-between text-[11px] text-slate-400 pb-2 truncate">
                <span class="truncate pr-2">${escapeHtml(docEntry.fileName || 'Uploaded file')}</span>
                <span>${escapeHtml(formatBytes(docEntry.fileSize))}</span>
              </div>`
          : ''
        }
        <div class="flex items-center gap-2">
          <label class="flex-1 py-2.5 px-3 rounded-xl ${hasFile ? 'bg-[#17243B] text-slate-200 border border-slate-700' : 'bg-[#67DDF2] text-[#111317]'
        } hover:opacity-90 text-xs font-black uppercase tracking-wider text-center cursor-pointer transition-opacity">
            <span>${hasFile ? 'Replace File' : 'Upload PDF / Photo'}</span>
            <input type="file" data-upload-slot="${slot.key}" accept=".pdf,image/*" class="hidden">
          </label>
          ${hasFile
          ? `<button type="button" data-preview-slot="${slot.key}"
                  class="py-2.5 px-3.5 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-xs font-black uppercase tracking-wider">
                  View / Save
                </button>`
          : ''
        }
        </div>
      `;
    }

    return `
      <div class="bg-[#111317] border border-slate-800 rounded-3xl p-6 flex flex-col justify-between space-y-4">
        <div class="space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-heading text-base font-black text-white leading-snug">${escapeHtml(slot.title)}</h3>
            ${badgeHtml}
          </div>
          <p class="text-xs text-slate-400 leading-relaxed">${escapeHtml(slot.subtitle)}</p>
          ${coachNoteHtml}
        </div>
        <div class="pt-3 border-t border-slate-800/80">
          ${actionsHtml}
        </div>
      </div>
    `;
  }).join('');
}

checklistGrid?.addEventListener('click', async (e) => {
  const openEsignBtn = e.target.closest('[data-open-esign]');
  const printEsignBtn = e.target.closest('[data-print-esign]');
  const previewSlotBtn = e.target.closest('[data-preview-slot]');

  if (openEsignBtn) {
    openEsignModal(openEsignBtn.getAttribute('data-open-esign'));
  }

  if (printEsignBtn) {
    const key = printEsignBtn.getAttribute('data-print-esign');
    const docEntry = playerDocsMap[key];
    if (docEntry) {
      openPrintableWaiverWindow(key, activePlayer, docEntry);
    }
  }

  if (previewSlotBtn) {
    const key = previewSlotBtn.getAttribute('data-preview-slot');
    const docEntry = playerDocsMap[key];
    if (!docEntry?.storagePath) return;
    try {
      const url = await getDownloadURL(ref(storage, docEntry.storagePath));
      const slot = PACKET_SLOTS.find((s) => s.key === key);
      openPreviewModal(slot?.title || docEntry.fileName, url, docEntry.mimeType || docEntry.fileName);
    } catch (err) {
      alert('Unable to open file right now.');
    }
  }
});

checklistGrid?.addEventListener('change', async (e) => {
  const fileInput = e.target.closest('input[data-upload-slot]');
  if (!fileInput || !fileInput.files?.[0] || !activePlayer) return;

  const slotKey = fileInput.getAttribute('data-upload-slot');
  const file = fileInput.files[0];
  await handleSlotFileUpload(slotKey, file, fileInput);
});

async function handleSlotFileUpload(slotKey, file, inputEl) {
  if (file.size > 15 * 1024 * 1024) {
    alert('File is larger than 15 MB. Please upload a smaller PDF or photo.');
    inputEl.value = '';
    return;
  }

  const labelSpan = inputEl.parentElement?.querySelector('span');
  const prevText = labelSpan?.textContent || 'Upload';
  if (labelSpan) labelSpan.textContent = 'Uploading...';

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `player_documents/${activePlayer.id}/${slotKey}_${Date.now()}_${safeName}`;
    await uploadBytes(ref(storage, storagePath), file, { contentType: file.type });

    // Remove previous storage object if replacing
    const existing = playerDocsMap[slotKey];
    if (existing?.storagePath && existing.storagePath !== storagePath) {
      try {
        await deleteObject(ref(storage, existing.storagePath));
      } catch (_) { }
    }

    const payload = {
      slotKey,
      category: 'checklist_upload',
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      storagePath,
      status: 'pending_review',
      coachNote: '',
      uploadedByEmail: currentUser.email,
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, 'players', activePlayer.id, 'documents', slotKey), payload);
    playerDocsMap[slotKey] = { id: slotKey, ...payload, updatedAt: new Date() };

    await syncPlayerDocSummary();
    renderPlayerHeaderAndPayment();
    renderChecklist();
  } catch (err) {
    console.error('Upload failed:', err);
    alert('Upload failed. Please verify Firebase Storage is enabled and try again.');
    if (labelSpan) labelSpan.textContent = prevText;
  }
}

// ==========================================
// DIGITAL E-SIGN MODAL & CANVAS
// ==========================================
function setupSignatureCanvas() {
  if (!esignCanvas) return;
  const ctx = esignCanvas.getContext('2d');
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let drawing = false;

  function getPos(evt) {
    const rect = esignCanvas.getBoundingClientRect();
    const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
    const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
    return {
      x: ((clientX - rect.left) * esignCanvas.width) / rect.width,
      y: ((clientY - rect.top) * esignCanvas.height) / rect.height
    };
  }

  function start(evt) {
    drawing = true;
    canvasHasStrokes = true;
    const p = getPos(evt);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    if (evt.cancelable) evt.preventDefault();
  }

  function move(evt) {
    if (!drawing) return;
    const p = getPos(evt);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (evt.cancelable) evt.preventDefault();
  }

  function end() {
    drawing = false;
  }

  esignCanvas.addEventListener('mousedown', start);
  esignCanvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);
  esignCanvas.addEventListener('touchstart', start, { passive: false });
  esignCanvas.addEventListener('touchmove', move, { passive: false });
  esignCanvas.addEventListener('touchend', end);
}

function clearCanvas() {
  if (!esignCanvas) return;
  const ctx = esignCanvas.getContext('2d');
  ctx.clearRect(0, 0, esignCanvas.width, esignCanvas.height);
  canvasHasStrokes = false;
}

setupSignatureCanvas();
esignClearCanvasBtn?.addEventListener('click', clearCanvas);

function openEsignModal(slotKey) {
  const slot = PACKET_SLOTS.find((s) => s.key === slotKey);
  if (!slot || !activePlayer) return;

  activeEsignSlotKey = slotKey;
  const existing = playerDocsMap[slotKey] || {};
  const f = existing.fields || {};

  esignModalTitle.textContent = slot.title;
  esignAgreementBody.innerHTML = getAgreementBodyHtml(slotKey);
  clearCanvas();

  // Dynamic input fields matching the exact Word/PDF packet
  if (slotKey === 'fees_agreement') {
    esignDynamicFields.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Player Legal Name *</label>
          <input type="text" id="ef-player-legal" required value="${escapeHtml(f.playerLegalName || activePlayer.playerName || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Date of Birth *</label>
          <input type="text" id="ef-dob" required value="${escapeHtml(f.dob || activePlayer.dob || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Parent / Guardian Name *</label>
          <input type="text" id="ef-parent-name" required value="${escapeHtml(f.parentName || activePlayer.parentName || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Relationship to Player *</label>
          <input type="text" id="ef-relationship" required placeholder="e.g. Mother, Father, Legal Guardian" value="${escapeHtml(f.relationship || 'Parent / Guardian')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Email *</label>
          <input type="email" id="ef-email" required value="${escapeHtml(f.email || activePlayer.parentEmail || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Mobile Phone *</label>
          <input type="text" id="ef-phone" required value="${escapeHtml(f.phone || activePlayer.phone || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
      </div>
    `;
  } else if (slotKey === 'emergency_auth') {
    const em = activePlayer.emergencyInfo || {};
    esignDynamicFields.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Primary Parent / Guardian *</label>
          <input type="text" id="ef-prim-name" required value="${escapeHtml(f.primaryContact || activePlayer.parentName || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Primary Phone *</label>
          <input type="text" id="ef-prim-phone" required value="${escapeHtml(f.primaryPhone || activePlayer.phone || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Alternate Emergency Contact *</label>
          <input type="text" id="ef-alt-name" required placeholder="Full name" value="${escapeHtml(f.altContact || em.altContact || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Alternate Phone *</label>
          <input type="text" id="ef-alt-phone" required placeholder="Phone number" value="${escapeHtml(f.altPhone || em.altPhone || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Relationship to Player *</label>
          <input type="text" id="ef-alt-rel" required placeholder="e.g. Grandparent, Aunt/Uncle" value="${escapeHtml(f.altRelationship || em.altRelationship || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Pediatrician / Clinic &amp; Phone (Optional)</label>
          <input type="text" id="ef-clinic" placeholder="Clinic name & phone" value="${escapeHtml(f.clinicName || '')}"
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">
        </div>
        <div class="sm:col-span-2">
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Allergies, Conditions, Medications, Rescue Med Location &amp; Instructions (Write "none" if applicable) *</label>
          <textarea id="ef-medical-notes" rows="2" required
            class="w-full px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-white text-xs">${escapeHtml(f.medicalNotes || activePlayer.medicalNotes || 'none')}</textarea>
        </div>
      </div>
    `;
  } else if (slotKey === 'code_of_conduct') {
    const choice = f.photoPermission || 'grant';
    esignDynamicFields.innerHTML = `
      <div class="p-4 rounded-2xl bg-[#111317] border border-slate-700 space-y-2.5">
        <span class="block text-xs font-black uppercase tracking-wider text-[#67DDF2]">Optional Photo and Video Permission *</span>
        <p class="text-xs text-slate-400 leading-relaxed">
          Permission covers public team or association posts, including signing-day photos, social media, the team website, and promotional or sponsor acknowledgments. A decline does not affect participation.
        </p>
        <div class="flex flex-col sm:flex-row gap-3 pt-1">
          <label class="flex items-center space-x-2 p-3 rounded-xl bg-[#17243B] border border-slate-700 cursor-pointer flex-1">
            <input type="radio" name="ef-photo-perm" value="grant" ${choice === 'grant' ? 'checked' : ''} class="text-[#B7F52A]">
            <span class="text-xs font-bold text-white">Yes, I give permission</span>
          </label>
          <label class="flex items-center space-x-2 p-3 rounded-xl bg-[#17243B] border border-slate-700 cursor-pointer flex-1">
            <input type="radio" name="ef-photo-perm" value="decline" ${choice === 'decline' ? 'checked' : ''} class="text-[#F02AA8]">
            <span class="text-xs font-bold text-white">No, I decline permission</span>
          </label>
        </div>
      </div>
    `;
  } else {
    esignDynamicFields.innerHTML = '';
  }

  if (slot.requiresPlayerSig) {
    esignPlayerSigBlock.classList.remove('hidden');
    esignPlayerSigInput.required = true;
    esignPlayerSigInput.value = existing.playerSignature || activePlayer.playerName || '';
  } else {
    esignPlayerSigBlock.classList.add('hidden');
    esignPlayerSigInput.required = false;
    esignPlayerSigInput.value = '';
  }

  esignParentSigInput.value = existing.parentSignature || activePlayer.parentName || '';
  esignConsentCheck.checked = false;
  esignModal.classList.remove('hidden');
}

function closeEsignModal() {
  esignModal.classList.add('hidden');
  activeEsignSlotKey = null;
}

esignModalClose?.addEventListener('click', closeEsignModal);
esignCancelBtn?.addEventListener('click', closeEsignModal);

esignForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!activeEsignSlotKey || !activePlayer) return;

  const slot = PACKET_SLOTS.find((s) => s.key === activeEsignSlotKey);
  if (!slot) return;

  esignSubmitBtn.disabled = true;
  esignSubmitBtn.textContent = 'Saving Signature...';

  let fields = {};
  if (activeEsignSlotKey === 'fees_agreement') {
    fields = {
      playerLegalName: document.getElementById('ef-player-legal')?.value.trim() || '',
      dob: document.getElementById('ef-dob')?.value.trim() || '',
      parentName: document.getElementById('ef-parent-name')?.value.trim() || '',
      relationship: document.getElementById('ef-relationship')?.value.trim() || '',
      email: document.getElementById('ef-email')?.value.trim() || '',
      phone: document.getElementById('ef-phone')?.value.trim() || ''
    };
  } else if (activeEsignSlotKey === 'emergency_auth') {
    fields = {
      primaryContact: document.getElementById('ef-prim-name')?.value.trim() || '',
      primaryPhone: document.getElementById('ef-prim-phone')?.value.trim() || '',
      altContact: document.getElementById('ef-alt-name')?.value.trim() || '',
      altPhone: document.getElementById('ef-alt-phone')?.value.trim() || '',
      altRelationship: document.getElementById('ef-alt-rel')?.value.trim() || '',
      clinicName: document.getElementById('ef-clinic')?.value.trim() || '',
      medicalNotes: document.getElementById('ef-medical-notes')?.value.trim() || 'none'
    };
  } else if (activeEsignSlotKey === 'code_of_conduct') {
    const selectedRadio = document.querySelector('input[name="ef-photo-perm"]:checked');
    fields = {
      photoPermission: selectedRadio ? selectedRadio.value : 'grant'
    };
  }

  const signatureDataUrl = canvasHasStrokes ? esignCanvas.toDataURL('image/png') : '';
  const nowIso = new Date().toISOString();

  const payload = {
    slotKey: activeEsignSlotKey,
    category: 'esign',
    title: slot.title,
    fields,
    parentSignature: esignParentSigInput.value.trim(),
    playerSignature: slot.requiresPlayerSig ? esignPlayerSigInput.value.trim() : '',
    signatureDataUrl,
    signedByEmail: currentUser.email,
    signedByUid: currentUser.uid,
    signedAtIso: nowIso,
    signedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    status: 'completed'
  };

  try {
    await setDoc(doc(db, 'players', activePlayer.id, 'documents', activeEsignSlotKey), payload);
    playerDocsMap[activeEsignSlotKey] = { id: activeEsignSlotKey, ...payload };

    // Sync emergency medical info onto player profile when emergency_auth is completed
    if (activeEsignSlotKey === 'emergency_auth') {
      activePlayer.medicalNotes = fields.medicalNotes;
      activePlayer.emergencyInfo = {
        altContact: fields.altContact,
        altPhone: fields.altPhone,
        altRelationship: fields.altRelationship,
        clinicName: fields.clinicName
      };
      await updateDoc(doc(db, 'players', activePlayer.id), {
        medicalNotes: fields.medicalNotes,
        emergencyInfo: activePlayer.emergencyInfo
      });
    }

    await syncPlayerDocSummary();
    renderPlayerHeaderAndPayment();
    renderChecklist();
    closeEsignModal();
  } catch (err) {
    console.error('Failed to save e-signature:', err);
    alert('Could not save signature. Please try again.');
  } finally {
    esignSubmitBtn.disabled = false;
    esignSubmitBtn.textContent = 'Sign & Save Official Form';
  }
});

// ==========================================
// UNIFORM ORDER FORM
// ==========================================
function populateUniformForm() {
  if (!activePlayer) return;
  const u = activePlayer.uniformOrder || {};
  uniJerseySize.value = u.jerseySize || '';
  uniHatInches.value = u.hatInches || '';
  const defaultLast = (activePlayer.playerName || '').trim().split(/\s+/).slice(-1)[0] || '';
  uniLastName.value = u.jerseyLastName || defaultLast.toUpperCase();
  uniNum1.value = u.firstChoiceNumber || '';
  uniNum2.value = u.secondChoiceNumber || '';
  uniBlackPants.checked = Boolean(u.blackPants);
  uniBlackSize.value = u.blackPantsSize || '';
  uniWhitePants.checked = Boolean(u.whitePants);
  uniWhiteSize.value = u.whitePantsSize || '';
  uniNoPants.checked = Boolean(u.noPantsOrder);

  if (activePlayer.uniformSubmitted) {
    uniformSavedBadge.textContent = 'Order Saved ✓';
    uniformSavedBadge.className =
      'px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  } else {
    uniformSavedBadge.textContent = 'Not Yet Submitted';
    uniformSavedBadge.className =
      'px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-slate-800 text-slate-300';
  }
  uniformSaveMsg.textContent = '';
}

uniNoPants?.addEventListener('change', () => {
  if (uniNoPants.checked) {
    uniBlackPants.checked = false;
    uniWhitePants.checked = false;
  }
});

[uniBlackPants, uniWhitePants].forEach((cb) => {
  cb?.addEventListener('change', () => {
    if (cb.checked) uniNoPants.checked = false;
  });
});

uniformForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!activePlayer) return;

  const btn = document.getElementById('uniform-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  const uniformOrder = {
    jerseySize: uniJerseySize.value,
    hatInches: uniHatInches.value.trim(),
    jerseyLastName: uniLastName.value.trim().toUpperCase(),
    firstChoiceNumber: uniNum1.value.trim(),
    secondChoiceNumber: uniNum2.value.trim(),
    blackPants: uniBlackPants.checked,
    blackPantsSize: uniBlackSize.value.trim(),
    whitePants: uniWhitePants.checked,
    whitePantsSize: uniWhiteSize.value.trim(),
    noPantsOrder: uniNoPants.checked
  };

  try {
    await updateDoc(doc(db, 'players', activePlayer.id), {
      uniformOrder,
      uniformSubmitted: true,
      uniformUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    activePlayer.uniformOrder = uniformOrder;
    activePlayer.uniformSubmitted = true;
    populateUniformForm();
    renderPlayerHeaderAndPayment();
    uniformSaveMsg.textContent = '✓ Uniform order saved! You can update it anytime before December 9.';
  } catch (err) {
    console.error('Failed to save uniform order:', err);
    alert('Could not save uniform order. Please try again.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Uniform Order';
  }
});

// ==========================================
// PERSONAL SAVED DOCUMENTS VAULT
// ==========================================
function renderCustomDocs() {
  if (customDocs.length === 0) {
    customDocsList.innerHTML = `
      <div class="p-5 rounded-2xl bg-[#151821] border border-slate-800 text-xs text-slate-400 text-center">
        No extra personal documents saved yet. Enter a title above and click "+ Upload &amp; Save File" to store copies of receipts, forms, or records.
      </div>
    `;
    return;
  }

  customDocsList.innerHTML = customDocs
    .map(
      (item) => `
      <div class="p-4 rounded-2xl bg-[#151821] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0">
          <h4 class="font-heading text-sm font-black text-white truncate">${escapeHtml(item.title || item.fileName)}</h4>
          <p class="text-[11px] text-slate-400 truncate">${escapeHtml(item.fileName)} • ${escapeHtml(formatBytes(item.fileSize))} • ${escapeHtml(formatDate(item.updatedAt))}</p>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <button type="button" data-custom-preview="${escapeHtml(item.id)}"
            class="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] text-xs font-bold uppercase tracking-wider">
            View / Save
          </button>
          <button type="button" data-custom-delete="${escapeHtml(item.id)}"
            class="px-3 py-2 rounded-xl bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-500/30 text-xs font-bold uppercase tracking-wider">
            Delete
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

customDocFileInput?.addEventListener('change', async () => {
  const file = customDocFileInput.files?.[0];
  if (!file || !activePlayer) return;

  const slotSelectEl = document.getElementById('custom-doc-slot-select');
  const selectedTarget = slotSelectEl?.value || 'custom';

  if (file.size > 15 * 1024 * 1024) {
    alert('File exceeds 15 MB limit.');
    customDocFileInput.value = '';
    return;
  }

  // If the parent selected one of the checklist requirements, route directly into that requirement slot so it auto-updates!
  if (selectedTarget !== 'custom') {
    await handleSlotFileUpload(selectedTarget, file, customDocFileInput);
    customDocTitleInput.value = '';
    customDocFileInput.value = '';
    if (slotSelectEl) slotSelectEl.value = 'custom';
    return;
  }

  const title = customDocTitleInput.value.trim() || file.name;

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `player_documents/${activePlayer.id}/custom_${Date.now()}_${safeName}`;
    await uploadBytes(ref(storage, storagePath), file, { contentType: file.type });

    const payload = {
      category: 'custom',
      title,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      storagePath,
      status: 'saved',
      uploadedByEmail: currentUser.email,
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, 'players', activePlayer.id, 'documents'), payload);
    customDocs.unshift({ id: docRef.id, ...payload, updatedAt: new Date() });
    customDocTitleInput.value = '';
    customDocFileInput.value = '';
    renderCustomDocs();
  } catch (err) {
    console.error('Custom upload failed:', err);
    alert('Upload failed. Please verify Firebase Storage is enabled and try again.');
  }
});

customDocsList?.addEventListener('click', async (e) => {
  const prevBtn = e.target.closest('[data-custom-preview]');
  const delBtn = e.target.closest('[data-custom-delete]');

  if (prevBtn) {
    const item = customDocs.find((d) => d.id === prevBtn.getAttribute('data-custom-preview'));
    if (!item) return;
    try {
      const url = await getDownloadURL(ref(storage, item.storagePath));
      openPreviewModal(item.title || item.fileName, url, item.mimeType || item.fileName);
    } catch (err) {
      alert('Unable to open file right now.');
    }
  }

  if (delBtn) {
    const item = customDocs.find((d) => d.id === delBtn.getAttribute('data-custom-delete'));
    if (!item || !confirm(`Delete "${item.title || item.fileName}" from saved documents?`)) return;
    try {
      if (item.storagePath) {
        try {
          await deleteObject(ref(storage, item.storagePath));
        } catch (_) { }
      }
      await deleteDoc(doc(db, 'players', activePlayer.id, 'documents', item.id));
      customDocs = customDocs.filter((d) => d.id !== item.id);
      renderCustomDocs();
    } catch (err) {
      alert('Could not delete document.');
    }
  }
});

// ==========================================
// PREVIEW MODAL HELPER
// ==========================================
function openPreviewModal(title, url, typeOrName = '') {
  previewTitle.textContent = title || 'Document Preview';
  previewDownload.href = url;
  const isPdf = String(typeOrName).toLowerCase().includes('pdf');
  if (isPdf) {
    previewBody.innerHTML = `<iframe src="${escapeHtml(url)}" class="w-full h-full border-0" title="PDF Preview"></iframe>`;
  } else {
    previewBody.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(title)}" class="max-w-full max-h-full object-contain p-4">`;
  }
  previewModal.classList.remove('hidden');
}

previewClose?.addEventListener('click', () => {
  previewModal.classList.add('hidden');
  previewBody.innerHTML = '';
});

previewModal?.addEventListener('click', (e) => {
  if (e.target === previewModal) {
    previewModal.classList.add('hidden');
    previewBody.innerHTML = '';
  }
});
