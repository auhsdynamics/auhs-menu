// Local stand-in for "firebase/firestore". Data lives in this browser's localStorage.
// Only the functions this project uses are implemented.
import { buildEmpty, buildSeed } from './seed';
import { DB_KEY, isDemoWiped } from './reset';

const TS = '__ts';

class Timestamp {
  constructor(ms) { this.ms = ms; }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
  get seconds() { return Math.floor(this.ms / 1000); }
}

/* ---------- value encoding ---------- */
const enc = (v) => {
  if (v instanceof Date) return { [TS]: v.getTime() };
  if (v && v.__sentinel === 'ts') return { [TS]: Date.now() };
  if (Array.isArray(v)) return v.map(enc);
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).forEach((k) => { if (v[k] !== undefined) o[k] = enc(v[k]); });
    return o;
  }
  return v;
};
const dec = (v) => {
  if (Array.isArray(v)) return v.map(dec);
  if (v && typeof v === 'object') {
    if (TS in v) return new Timestamp(v[TS]);
    const o = {};
    Object.keys(v).forEach((k) => { o[k] = dec(v[k]); });
    return o;
  }
  return v;
};
const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v) && !(TS in v);
const deepMerge = (a = {}, b = {}) => {
  const out = { ...a };
  Object.keys(b).forEach((k) => { out[k] = isPlain(b[k]) && isPlain(a[k]) ? deepMerge(a[k], b[k]) : b[k]; });
  return out;
};

/* ---------- storage ---------- */
let store;
try {
  const raw = localStorage.getItem(DB_KEY);
  store = raw ? JSON.parse(raw) : null;
} catch { store = null; }
if (!store) {
  store = isDemoWiped() ? buildEmpty() : buildSeed();
  try { localStorage.setItem(DB_KEY, JSON.stringify(store)); } catch { /* ignore */ }
}

const listeners = new Set();
const notify = () => [...listeners].forEach((fn) => fn());

function commit(next) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(next));
  } catch {
    const e = new Error('Browser storage is full. Delete some photos and try again.');
    e.code = 'storage-full';
    throw e;
  }
  store = next;
  notify();
}

// keep several tabs in sync (customer in one tab, restaurant in another)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY && e.newValue) {
      try { store = JSON.parse(e.newValue); notify(); } catch { /* ignore */ }
    }
  });
}

/* ---------- refs ---------- */
export const getFirestore = () => ({ type: 'db' });
export const serverTimestamp = () => ({ __sentinel: 'ts' });
export const increment = (n) => ({ __sentinel: 'inc', n });
export const deleteField = () => ({ __sentinel: 'del' });

const rid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);
const mkDoc = (path) => ({ type: 'doc', path, id: path.split('/').pop() });

export function collection(base, ...segs) {
  const path = base?.type === 'doc' ? [base.path, ...segs].join('/') : segs.join('/');
  return { type: 'collection', path };
}

export function doc(base, ...segs) {
  if (base?.type === 'collection') return mkDoc(`${base.path}/${segs[0] || rid()}`);
  return mkDoc(segs.join('/'));
}

export const where = (field, op, value) => ({ kind: 'where', field, op, value });
export const limit = (n) => ({ kind: 'limit', n });
export const orderBy = (field, dir = 'asc') => ({ kind: 'orderBy', field, dir });
export const query = (col, ...constraints) => ({ type: 'query', path: col.path, constraints });

/* ---------- reads ---------- */
function docsOf(target) {
  const colPath = target.path;
  let rows = Object.keys(store)
    .filter((k) => k.startsWith(`${colPath}/`) && !k.slice(colPath.length + 1).includes('/'))
    .map((k) => ({ path: k, id: k.split('/').pop(), raw: store[k] }));
  (target.constraints || []).forEach((c) => {
    if (c.kind === 'where') {
      if (c.op !== '==') throw new Error(`Local mode only supports "==" queries (got ${c.op}).`);
      rows = rows.filter((r) => r.raw[c.field] === c.value);
    }
  });
  const ob = (target.constraints || []).find((c) => c.kind === 'orderBy');
  if (ob) {
    const val = (r) => { const v = r.raw[ob.field]; return v && typeof v === 'object' && TS in v ? v[TS] : v; };
    rows = [...rows].sort((a, b) => { const x = val(a), y = val(b); return (x > y ? 1 : x < y ? -1 : 0) * (ob.dir === 'desc' ? -1 : 1); });
  }
  const lim = (target.constraints || []).find((c) => c.kind === 'limit');
  if (lim) rows = rows.slice(0, lim.n);
  return rows;
}

function snapshotFor(target) {
  if (target.type === 'doc') {
    const raw = store[target.path];
    return { id: target.id, ref: target, exists: () => raw !== undefined, data: () => (raw === undefined ? undefined : dec(raw)) };
  }
  const docs = docsOf(target).map((r) => ({ id: r.id, ref: mkDoc(r.path), exists: () => true, data: () => dec(r.raw) }));
  return { docs, size: docs.length, empty: docs.length === 0, forEach: (fn) => docs.forEach(fn) };
}

export const getDocs = async (target) => snapshotFor(target);
export const getDoc = async (target) => snapshotFor(target);
export const getCountFromServer = async (target) => ({ data: () => ({ count: docsOf(target).length }) });

export function onSnapshot(target, next, error) {
  const run = () => {
    try { next(snapshotFor(target)); } catch (e) { error?.(e); }
  };
  listeners.add(run);
  setTimeout(run, 0);
  return () => listeners.delete(run);
}

/* ---------- writes ---------- */
function applyFields(existing, fields) {
  const out = { ...existing };
  Object.keys(fields).forEach((k) => {
    const v = fields[k];
    if (v === undefined) return;
    if (v && v.__sentinel === 'del') { delete out[k]; return; }
    out[k] = v && v.__sentinel === 'inc' ? (Number(existing[k]) || 0) + v.n : enc(v);
  });
  return out;
}

function applyOp(state, op) {
  const { kind, ref, data, merge } = op;
  if (kind === 'set') {
    state[ref.path] = merge && state[ref.path] ? deepMerge(state[ref.path], enc(data)) : enc(data);
  } else if (kind === 'update') {
    if (!state[ref.path]) { const e = new Error('No document to update.'); e.code = 'not-found'; throw e; }
    state[ref.path] = applyFields(state[ref.path], data);
  } else if (kind === 'delete') {
    delete state[ref.path];
  }
}

function run(ops) {
  const next = { ...store };
  ops.forEach((op) => applyOp(next, op));
  commit(next);
}

export const setDoc = async (ref, data, opts = {}) => run([{ kind: 'set', ref, data, merge: opts.merge }]);
export const updateDoc = async (ref, data) => run([{ kind: 'update', ref, data }]);
export const deleteDoc = async (ref) => run([{ kind: 'delete', ref }]);
export const addDoc = async (col, data) => {
  const ref = doc(col);
  run([{ kind: 'set', ref, data }]);
  return ref;
};

export function writeBatch() {
  const ops = [];
  const b = {
    set: (ref, data, opts = {}) => { ops.push({ kind: 'set', ref, data, merge: opts.merge }); return b; },
    update: (ref, data) => { ops.push({ kind: 'update', ref, data }); return b; },
    delete: (ref) => { ops.push({ kind: 'delete', ref }); return b; },
    commit: async () => run(ops),
  };
  return b;
}
