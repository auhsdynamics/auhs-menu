import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

// Writes one line to the super admin activity log. Never blocks the main action.
export function logActivity(user, type, text) {
  return addDoc(collection(db, 'activity'), { type, text, by: user?.email || 'admin', at: serverTimestamp() }).catch(() => {});
}
