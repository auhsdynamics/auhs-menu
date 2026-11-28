// Local stand-in for "firebase/auth". Accounts live in this browser's localStorage.
import { SEED_USERS } from './seed';
import { AUTH_KEY, isDemoWiped } from './reset';

let state;
try { state = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { state = null; }
if (!state) {
  state = { users: SEED_USERS.filter((u) => !isDemoWiped() || u.uid === 'admin-1').map(({ uid, email, password }) => ({ uid, email, password })), current: null };
  try { localStorage.setItem(AUTH_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

const subs = new Set();
const save = () => { try { localStorage.setItem(AUTH_KEY, JSON.stringify(state)); } catch { /* ignore */ } };
const current = () => {
  const u = state.users.find((x) => x.uid === state.current);
  return u ? { uid: u.uid, email: u.email } : null;
};
const emit = () => { const u = current(); [...subs].forEach((cb) => cb(u)); };
const fail = (code) => { const e = new Error(code); e.code = code; throw e; };

export const getAuth = () => ({ get currentUser() { return current(); } });

export function onAuthStateChanged(_auth, cb) {
  subs.add(cb);
  setTimeout(() => cb(current()), 0);
  return () => subs.delete(cb);
}

export async function signInWithEmailAndPassword(_auth, email, password) {
  const u = state.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u || u.password !== password) fail('auth/invalid-credential');
  state.current = u.uid;
  save(); emit();
  return { user: current() };
}

export async function createUserWithEmailAndPassword(_auth, email, password) {
  if (!/^\S+@\S+\.\S+$/.test(email)) fail('auth/invalid-email');
  if (password.length < 6) fail('auth/weak-password');
  if (state.users.some((x) => x.email.toLowerCase() === email.toLowerCase())) fail('auth/email-already-in-use');
  const uid = `u-${Math.random().toString(36).slice(2, 10)}`;
  state.users.push({ uid, email, password });
  state.current = uid;
  save(); emit();
  return { user: current() };
}

export async function signOut() {
  state.current = null;
  save(); emit();
}

export async function sendPasswordResetEmail() { /* nothing to send in local mode */ }
