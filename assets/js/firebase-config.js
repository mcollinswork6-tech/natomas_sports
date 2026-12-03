// Firebase Configuration for Natomas Sport Association
// Project ID: natomassport

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { 
  getFirestore, 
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
  orderBy, 
  onSnapshot, 
  serverTimestamp 
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {
  getStorage,
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js';

// Association Administrators (Full Admin + Coach Access)
export const ORG_ADMIN_EMAILS = [
  'mcollinswork6@gmail.com',
  'courtneymaecollins@gmail.com',
  'admin@natomassportsassociation.org'
];

// Default Coaching Staff Emails (Coaches Portal Access, Default Scoped to Bad Hops 11U)
export const DEFAULT_COACH_EMAILS = [
  'headcoach.badhops@gmail.com',
  'coaches@natomassportsassociation.org',
  'badhops@natomassportsassociation.org'
];

export const AUTHORIZED_COACH_EMAILS = [
  ...ORG_ADMIN_EMAILS,
  ...DEFAULT_COACH_EMAILS
];

// Resolve detailed Staff Role & Team Scope
export async function getStaffProfile(user) {
  const denied = { authorized: false, isOrgAdmin: false, isCoach: false, role: null, team: null };
  if (!user || !user.email) return denied;

  // 1. Custom Server Claims Check
  try {
    const idTokenResult = await user.getIdTokenResult();
    if (idTokenResult.claims?.admin === true) {
      return { authorized: true, isOrgAdmin: true, isCoach: true, role: 'admin', team: 'all' };
    }
    if (idTokenResult.claims?.coach === true) {
      return {
        authorized: true,
        isOrgAdmin: false,
        isCoach: true,
        role: 'coach',
        team: idTokenResult.claims.team || 'Bad Hops 11U'
      };
    }
  } catch (err) {
    console.warn('Could not check token claims:', err);
  }

  // Require verified email ownership for email-based staff matches
  if (!user.emailVerified) return denied;

  const normalizedEmail = user.email.toLowerCase().trim();

  // 2. Association Admin Whitelist
  if (ORG_ADMIN_EMAILS.some((e) => e.toLowerCase().trim() === normalizedEmail)) {
    return { authorized: true, isOrgAdmin: true, isCoach: true, role: 'admin', team: 'all' };
  }

  // 3. Dynamic Firestore 'authorized_staff' Directory Lookup (Overrides or Extends Coach Access)
  try {
    const staffDocRef = doc(db, 'authorized_staff', normalizedEmail);
    const staffDoc = await getDoc(staffDocRef);
    if (staffDoc.exists()) {
      const data = staffDoc.data();
      if (data.active === false) return denied;
      if (data.role === 'admin') {
        return { authorized: true, isOrgAdmin: true, isCoach: true, role: 'admin', team: 'all' };
      }
      return {
        authorized: true,
        isOrgAdmin: false,
        isCoach: true,
        role: 'coach',
        team: data.team || 'Bad Hops 11U'
      };
    }
  } catch (_) {}

  // 4. Default Coach Whitelist Fallback
  if (DEFAULT_COACH_EMAILS.some((e) => e.toLowerCase().trim() === normalizedEmail)) {
    return { authorized: true, isOrgAdmin: false, isCoach: true, role: 'coach', team: 'Bad Hops 11U' };
  }

  return denied;
}

export async function isOrgAdminUser(user) {
  const profile = await getStaffProfile(user);
  return profile.isOrgAdmin;
}

export async function isAuthorizedStaff(user) {
  const profile = await getStaffProfile(user);
  return profile.authorized;
}

export const firebaseConfig = {
  projectId: "natomassport",
  appId: "1:492196966283:web:f8301b45d15dd47130898e",
  storageBucket: "natomassport.firebasestorage.app",
  apiKey: "AIzaSyDn2pEDqOKZFf2mYEcJvAlyr0DCy8px10g",
  authDomain: "natomassport.firebaseapp.com",
  messagingSenderId: "492196966283",
  measurementId: "G-59N27H7QK9"
};

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);

// Initialize Cloud Firestore
export const db = getFirestore(app);

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Cloud Storage
export const storage = getStorage(app);

export {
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
  orderBy,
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
  signInWithRedirect,
  getRedirectResult,
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
};
