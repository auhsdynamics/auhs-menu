import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase is live by default. Set VITE_BACKEND=mock only to run browser demo data.
export const isMock = import.meta.env.VITE_BACKEND === 'mock';
export const PROJECT_OWNER_EMAIL = 'aushdynamics@gmail.com';

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCeER-An9a4LfB1MiJqW5y0qs6PjW4YWzQ',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'menu-saas-3-fb97a.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'menu-saas-3-fb97a',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'menu-saas-3-fb97a.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '291044753750',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:291044753750:web:84380683b1080f1e2216f7',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-G1MWD03WDF',
};

export const isConfigured = isMock || Boolean(cfg.apiKey && cfg.projectId && cfg.appId);

let auth = null;
let db = null;
let analytics = null;

if (isConfigured) {
  const app = initializeApp(cfg);
  auth = getAuth(app);
  db = getFirestore(app);

  if (!isMock) {
    isSupported().then((supported) => {
      if (supported) analytics = getAnalytics(app);
    }).catch(() => {});
  }
}

export { auth, db, analytics };
