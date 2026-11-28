export const DB_KEY = 'menuqr-local-db-v1';
export const AUTH_KEY = 'menuqr-local-auth-v1';
export const WIPED_KEY = 'menuqr-demo-wiped-v1';

export const isDemoWiped = () => {
  try { return localStorage.getItem(WIPED_KEY) === '1'; } catch { return false; }
};

// Brings the demo restaurants back (only possible until the demo data is wiped for good).
export function resetLocalData() {
  try {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(AUTH_KEY);
  } catch {
    /* ignore */
  }
  window.location.href = '/login';
}

// Permanently removes every demo restaurant, menu, order, payment and login.
// Keeps platform settings, plans and the super admin account. The demo data is never re-created afterwards.
export function wipeDemoData() {
  try {
    const db = JSON.parse(localStorage.getItem(DB_KEY) || '{}');
    const keep = {};
    Object.keys(db).forEach((k) => {
      if (k.startsWith('settings/') || k.startsWith('plans/') || k === 'users/admin-1') keep[k] = db[k];
    });
    localStorage.setItem(DB_KEY, JSON.stringify(keep));
    const auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
    if (auth) {
      auth.users = auth.users.filter((u) => u.uid === 'admin-1');
      if (auth.current && auth.current !== 'admin-1') auth.current = null;
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
    }
    localStorage.removeItem('menuqr-my-orders');
    localStorage.setItem(WIPED_KEY, '1');
  } catch { /* ignore */ }
  window.location.href = '/admin';
}
