import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Lock, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { useRestaurantPlan } from '../../context/useRestaurantPlan';
import { Badge, Empty, Field, Modal, PageHeader, Spinner, Toggle, useConfirm, useToast } from '../../components/ui';
import { fmtDate, formatPrice, friendlyError, toDate, toInputDate } from '../../lib/utils';

const blank = { code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0, usageLimit: 0, expiresAt: '', active: true };

function CouponModal({ open, coupon, onClose, rid }) {
  const toast = useToast();
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF(coupon ? { ...blank, ...coupon, expiresAt: toInputDate(coupon.expiresAt) } : blank); }, [open, coupon]);

  const save = async (e) => {
    e.preventDefault();
    const code = f.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) return toast.error('The code needs at least 3 letters or numbers.');
    if (f.type === 'percent' && (f.value <= 0 || f.value > 100)) return toast.error('A percent discount must be between 1 and 100.');
    setBusy(true);
    try {
      const data = {
        code, type: f.type, value: Number(f.value) || 0, minOrder: Number(f.minOrder) || 0, maxDiscount: Number(f.maxDiscount) || 0,
        usageLimit: Number(f.usageLimit) || 0, used: coupon?.used || 0, active: f.active,
        expiresAt: f.expiresAt ? new Date(`${f.expiresAt}T23:59:59`) : null, createdAt: coupon?.createdAt || serverTimestamp(),
      };
      await setDoc(doc(db, 'restaurants', rid, 'coupons', code), data);
      toast(coupon ? 'Coupon saved' : 'Coupon created');
      onClose();
    } catch (err) { toast.error(friendlyError(err)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <Modal open={open} onClose={onClose} title={coupon ? `Edit ${coupon.code}` : 'New coupon'}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="coupon-form" className="btn-primary" disabled={busy}>{busy && <Spinner />} Save coupon</button></>}>
      <form id="coupon-form" onSubmit={save} className="space-y-4">
        <Field label="Code guests type" hint="Letters and numbers only, like EID100."><input className="input font-mono uppercase" required disabled={Boolean(coupon)} value={f.code} onChange={set('code')} placeholder="WELCOME10" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount type"><select className="input" value={f.type} onChange={set('type')}><option value="percent">Percent off</option><option value="fixed">Fixed amount off</option></select></Field>
          <Field label={f.type === 'percent' ? 'Percent' : 'Amount'}><input className="input" type="number" min="1" required value={f.value} onChange={set('value')} /></Field>
          <Field label="Minimum order" hint="0 means no minimum."><input className="input" type="number" min="0" value={f.minOrder} onChange={set('minOrder')} /></Field>
          {f.type === 'percent' && <Field label="Maximum discount" hint="0 means no cap."><input className="input" type="number" min="0" value={f.maxDiscount} onChange={set('maxDiscount')} /></Field>}
          <Field label="Total uses allowed" hint="0 means unlimited."><input className="input" type="number" min="0" value={f.usageLimit} onChange={set('usageLimit')} /></Field>
          <Field label="Expires on" hint="Leave empty for no end date."><input className="input" type="date" value={f.expiresAt} onChange={set('expiresAt')} /></Field>
        </div>
        <label className="flex items-center justify-between rounded-xl bg-slate-50 p-4 text-sm font-semibold">Coupon is active <Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Active" /></label>
      </form>
    </Modal>
  );
}

export default function Coupons() {
  const { restaurant: r } = useAuth();
  const P = useRestaurantPlan(r);
  const toast = useToast();
  const confirm = useConfirm();
  const [list, setList] = useState(null);
  const [modal, setModal] = useState({ open: false, coupon: null });

  useEffect(() => {
    if (!P.has('coupons')) return;
    return onSnapshot(collection(db, 'restaurants', r.id, 'coupons'), (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))), () => setList([]));
  }, [r.id, P.has('coupons')]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!P.has('coupons'))
    return (
      <>
        <PageHeader title="Coupons" />
        <Empty icon={Lock} title="Coupons are not in your plan" text="Create codes like EID100 or WELCOME10 that guests apply at checkout to get a discount."
          action={<Link to="/app/billing" className="btn-primary">See plans</Link>} />
      </>
    );
  if (!list) return <div className="grid place-items-center py-24"><Spinner className="text-brand" /></div>;

  const state = (c) => {
    const exp = toDate(c.expiresAt);
    if (c.active === false) return ['gray', 'Off'];
    if (exp && exp < new Date()) return ['red', 'Expired'];
    if (c.usageLimit > 0 && (c.used || 0) >= c.usageLimit) return ['red', 'Fully used'];
    return ['green', 'Active'];
  };

  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes guests enter when they order." actions={<button className="btn-primary" onClick={() => setModal({ open: true, coupon: null })}><Plus size={16} /> New coupon</button>} />
      {list.length === 0 ? (
        <Empty icon={Tag} title="No coupons yet" text="Create your first coupon to bring guests back or fill slow hours." action={<button className="btn-primary" onClick={() => setModal({ open: true, coupon: null })}><Plus size={16} /> New coupon</button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((c) => {
            const [tone, label] = state(c);
            return (
              <div key={c.id} className="card relative overflow-hidden p-5">
                <span className="absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-paper" /><span className="absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-paper" />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xl font-extrabold tracking-wider">{c.code}</p>
                    <p className="mt-0.5 font-display text-lg font-bold text-brand">{c.type === 'percent' ? `${c.value}% off` : `${formatPrice(r.currency, c.value)} off`}</p>
                  </div>
                  <Badge tone={tone}>{label}</Badge>
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  {c.minOrder > 0 ? `Min order ${formatPrice(r.currency, c.minOrder)}. ` : ''}{c.type === 'percent' && c.maxDiscount > 0 ? `Up to ${formatPrice(r.currency, c.maxDiscount)}. ` : ''}
                  {c.expiresAt ? `Ends ${fmtDate(c.expiresAt)}.` : 'No end date.'}
                </p>
                <p className="mt-1 text-sm font-semibold">{c.used || 0} used{c.usageLimit > 0 ? ` of ${c.usageLimit}` : ''}</p>
                <div className="mt-3 flex items-center justify-between border-t border-dashed border-slate-200 pt-3">
                  <Toggle checked={c.active !== false} onChange={(v) => updateDoc(doc(db, 'restaurants', r.id, 'coupons', c.id), { active: v }).catch((e) => toast.error(friendlyError(e)))} label={`${c.code} active`} />
                  <div className="flex">
                    <button aria-label="Edit" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => setModal({ open: true, coupon: c })}><Pencil size={16} /></button>
                    <button aria-label="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={async () => { if (await confirm({ title: `Delete ${c.code}?`, text: 'Guests will no longer be able to use this code.', confirmText: 'Delete coupon' })) deleteDoc(doc(db, 'restaurants', r.id, 'coupons', c.id)).catch((e) => toast.error(friendlyError(e))); }}><Trash2 size={16} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <CouponModal open={modal.open} coupon={modal.coupon} rid={r.id} onClose={() => setModal({ open: false, coupon: null })} />
    </>
  );
}
