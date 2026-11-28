import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Local demo mode is the default. Set VITE_BACKEND=firebase in .env to use real Firebase.
export const isMock = import.meta.env.VITE_BACKEND !== 'firebase';
export const PROJECT_OWNER_EMAIL = 'aushdynamics@gmail.com';

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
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
