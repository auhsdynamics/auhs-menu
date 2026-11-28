import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { toDate } from '../../lib/utils';

// Live list of a top-level collection (super admin only)
export function useCollection(name) {
  const [rows, setRows] = useState(null);
  useEffect(
    () => onSnapshot(collection(db, name), (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([])),
    [name]
  );
  return rows;
}

export const byNewest = (a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0);

export function addPeriod(date, period) {
  const d = new Date(date);
  if (period === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}
