import { useMemo, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Check, Image as ImageIcon, Receipt, X } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { Badge, Empty, Field, FullLoader, Modal, PageHeader, Spinner, StatCard, Tabs, useToast } from '../../components/ui';
import { fmtDate, formatPrice, friendlyError, toDate } from '../../lib/utils';
import { logActivity } from '../../lib/log';
import { addPeriod, byNewest, useCollection } from './data';

const tone = { pending: 'amber', approved: 'green', rejected: 'red' };

export default function Payments() {
  const { user } = useAuth();
  const { settings } = usePlatform();
  const pays = useCollection('payments');
  const rests = useCollection('restaurants');
  const toast = useToast();
  const [tab, setTab] = useState('pending');
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [view, setView] = useState(null);

  const rows = useMemo(() => (pays ? [...pays].sort(byNewest) : []), [pays]);
  if (!pays || !rests) return <FullLoader />;

  const count = (s) => rows.filter((p) => p.status === s).length;
  const list = rows.filter((p) => tab === 'all' || p.status === tab);
  const total = rows.filter((p) => p.status === 'approved').reduce((s, p) => s + Number(p.amount || 0), 0);

  const approve = async (p) => {
    const r = rests.find((x) => x.id === p.restaurantId);
    if (!r) return toast.error('This restaurant no longer exists.');
    setBusy(p.id);
    try {
      const current = toDate(r.paidUntil);
      const stillPaid = current && current > new Date() && r.planId === p.planId;
      const until = addPeriod(stillPaid ? current : new Date(), p.period);
      const b = writeBatch(db);
      b.update(doc(db, 'payments', p.id), { status: 'approved', reviewedAt: serverTimestamp(), reviewedBy: user.uid });
      b.update(doc(db, 'restaurants', p.restaurantId), { planId: p.planId, paidUntil: until, active: true });
      await b.commit();
      logActivity(user, 'payment', `Approved payment ${formatPrice(settings.currency, p.amount)} from ${p.restaurantName} (${p.planName}, ${p.period})`);
      toast(`Approved. ${p.restaurantName} is active until ${fmtDate(until)}.`);
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(''); }
  };

  const doReject = async () => {
    setBusy(reject.id);
    try {
      const b = writeBatch(db);
      b.update(doc(db, 'payments', reject.id), { status: 'rejected', adminNote: reason.trim() || 'Payment could not be verified.', reviewedAt: serverTimestamp(), reviewedBy: user.uid });
      await b.commit();
      logActivity(user, 'payment', `Rejected payment ${formatPrice(settings.currency, reject.amount)} from ${reject.restaurantName}`);
      toast('Payment rejected');
      setReject(null); setReason('');
    } catch (e) { toast.error(friendlyError(e)); } finally { setBusy(''); }
  };

  return (
    <>
      <PageHeader title="Payments" subtitle="Open the screenshot, confirm the money reached your account, then approve." />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard icon={Receipt} label="Waiting" value={count('pending')} tone="amber" />
        <StatCard icon={Check} label="Approved" value={count('approved')} tone="green" />
        <StatCard label="Total collected" value={formatPrice(settings.currency, total)} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'Waiting', count: count('pending') }, { value: 'approved', label: 'Approved', count: count('approved') }, { value: 'rejected', label: 'Rejected', count: count('rejected') }, { value: 'all', label: 'All', count: rows.length }]} />

      <div className="mt-4">
        {list.length === 0 ? <Empty icon={Receipt} title="Nothing here" text="Payments sent by restaurants will show up in this list." /> : (
          <div className="space-y-3">
            {list.map((p) => (
              <div key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex items-center gap-2">
                    <p className="font-display font-bold">{p.restaurantName}</p>
                    <Badge tone={tone[p.status]}>{p.status}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">{p.ownerEmail}</p>
                  <p className="mt-1.5 text-sm"><span className="font-semibold">{p.planName}</span> ({p.period}) via <span className="font-semibold">{settings.payments?.[p.method]?.title || p.method}</span></p>
                  <p className="text-sm">{p.txnId ? <>Transaction ID: <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] font-semibold">{p.txnId}</span></> : <span className="text-slate-500">No transaction ID given</span>}{p.sender && <span className="text-slate-500"> from {p.sender}</span>}</p>
                  {p.note && <p className="mt-1 text-sm text-slate-500">Note: {p.note}</p>}
                  {p.adminNote && <p className="mt-1 text-sm text-red-600">{p.adminNote}</p>}
                  <p className="mt-1 text-xs text-slate-400">Sent {fmtDate(p.createdAt)}</p>
                </div>
                {p.screenshot ? (
                  <button onClick={() => setView(p)} aria-label="View payment screenshot" className="group relative h-20 w-14 shrink-0 overflow-hidden rounded-lg ring-1 ring-slate-200 transition hover:ring-brand">
                    <img src={p.screenshot} alt="" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 grid place-items-center bg-ink/0 text-white opacity-0 transition group-hover:bg-ink/50 group-hover:opacity-100"><ImageIcon size={18} /></span>
                  </button>
                ) : <span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">No screenshot</span>}
                <p className="font-display text-2xl font-extrabold">{formatPrice(settings.currency, p.amount)}</p>
                {p.status === 'pending' && (
                  <div className="flex gap-2">
                    <button className="btn-primary" disabled={busy === p.id} onClick={() => approve(p)}>{busy === p.id ? <Spinner /> : <Check size={16} />} Approve</button>
                    <button className="btn-danger" onClick={() => setReject(p)}><X size={16} /> Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={Boolean(view)} onClose={() => setView(null)} wide title={view ? `Payment from ${view.restaurantName}` : ''}
        footer={<button className="btn-ghost" onClick={() => setView(null)}>Close</button>}>
        {view && (
          <div>
            <p className="mb-3 text-sm text-slate-600">Check that the amount is <b>{formatPrice(settings.currency, view.amount)}</b> and the money reached your {settings.payments?.[view.method]?.title || view.method} account.</p>
            <img src={view.screenshot} alt="Payment screenshot" className="mx-auto max-h-[65vh] rounded-xl ring-1 ring-slate-200" />
          </div>
        )}
      </Modal>

      <Modal open={Boolean(reject)} onClose={() => setReject(null)} title="Reject payment"
        footer={<><button className="btn-ghost" onClick={() => setReject(null)}>Cancel</button><button className="btn-danger" onClick={doReject} disabled={busy === reject?.id}>Reject payment</button></>}>
        <Field label="Reason shown to the restaurant"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Transaction ID not found" /></Field>
      </Modal>
    </>
  );
}
