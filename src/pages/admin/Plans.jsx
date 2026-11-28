import { useState } from 'react';
import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { Check, DatabaseZap, EyeOff, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { usePlatform } from '../../context/PlatformContext';
import { useAuth } from '../../context/AuthContext';
import { logActivity } from '../../lib/log';
import { Badge, Field, Modal, PageHeader, Spinner, Toggle, useConfirm, useToast } from '../../components/ui';
import { DEFAULT_PLANS, FEATURES, LIMITS, NEW_PLAN_TEMPLATE, limitText } from '../../lib/defaults';
import { cn, formatPrice, friendlyError, slugify } from '../../lib/utils';
import { useCollection } from './data';

function PlanModal({ plan, isNew, onClose, existingIds }) {
  const toast = useToast();
  const { user } = useAuth();
  const [f, setF] = useState(() => JSON.parse(JSON.stringify(plan)));
  const [busy, setBusy] = useState(false);

  const setLimit = (k, v) => setF({ ...f, limits: { ...f.limits, [k]: v } });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const id = isNew ? slugify(f.name) || `plan-${Date.now()}` : f.id;
      if (isNew && existingIds.includes(id)) throw new Error('A plan with this name already exists.');
      const { _key, id: _id, ...data } = f;
      data.priceMonthly = Number(data.priceMonthly) || 0;
      data.priceYearly = Number(data.priceYearly) || 0;
      data.order = Number(data.order) || 0;
      await setDoc(doc(db, 'plans', id), data);
      logActivity(user, 'plan', `${isNew ? 'Created' : 'Edited'} plan ${data.name} (${data.priceMonthly}/month)`);
      toast(isNew ? 'Plan created' : 'Plan saved');
      onClose();
    } catch (err) { toast.error(friendlyError(err)); } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} wide title={isNew ? 'New plan' : `Edit ${plan.name}`}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button form="plan-form" className="btn-primary" disabled={busy}>{busy && <Spinner />} Save plan</button></>}>
      <form id="plan-form" onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan name"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Sort order" hint="Smaller number shows first."><input className="input" type="number" value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} /></Field>
        </div>
        <Field label="Short description"><input className="input" value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Monthly price"><input className="input" type="number" min="0" value={f.priceMonthly} onChange={(e) => setF({ ...f, priceMonthly: e.target.value })} /></Field>
          <Field label="Yearly price" hint="Set 0 to hide the yearly option."><input className="input" type="number" min="0" value={f.priceYearly} onChange={(e) => setF({ ...f, priceYearly: e.target.value })} /></Field>
        </div>
        <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 text-sm font-semibold">Visible to customers <Toggle checked={f.active !== false} onChange={(v) => setF({ ...f, active: v })} label="Visible" /></label>
          <label className="flex items-center justify-between gap-3 text-sm font-semibold">Mark as "Most chosen" <Toggle checked={Boolean(f.popular)} onChange={(v) => setF({ ...f, popular: v })} label="Popular" /></label>
        </div>

        <div>
          <p className="label">Limits</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {LIMITS.map((l) => {
              const v = f.limits?.[l.key] ?? 0;
              return (
                <div key={l.key} className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[13px] font-semibold">{l.label}</p>
                  <input className="input mt-2" type="number" min="0" disabled={v === -1} value={v === -1 ? '' : v} placeholder={v === -1 ? 'Unlimited' : ''} onChange={(e) => setLimit(l.key, Number(e.target.value))} />
                  <label className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-600">
                    <input type="checkbox" checked={v === -1} onChange={(e) => setLimit(l.key, e.target.checked ? -1 : 10)} /> Unlimited
                  </label>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <p className="label">Features included</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {FEATURES.map((ft) => (
              <label key={ft.key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium">
                {ft.label}
                <Toggle checked={Boolean(f.features?.[ft.key])} onChange={(v) => setF({ ...f, features: { ...f.features, [ft.key]: v } })} label={ft.label} />
              </label>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function Plans() {
  const { plans, usingDefaults, settings } = usePlatform();
  const rests = useCollection('restaurants');
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const [seeding, setSeeding] = useState(false);

  const seed = async () => {
    setSeeding(true);
    try {
      const b = writeBatch(db);
      DEFAULT_PLANS.forEach(({ id, ...p }) => b.set(doc(db, 'plans', id), p));
      await b.commit();
      toast('Plans saved. You can now edit them.');
    } catch (e) { toast.error(friendlyError(e)); } finally { setSeeding(false); }
  };

  const remove = async (p) => {
    const using = rests?.filter((r) => r.planId === p.id).length || 0;
    if (p.id === settings.defaultPlanId) return toast.error('This is the default plan for new sign-ups. Choose another default in Settings first.');
    if (!(await confirm({ title: `Delete "${p.name}"?`, text: using ? `${using} restaurants are on this plan. They will fall back to the first plan.` : 'No restaurants use this plan.', confirmText: 'Delete plan' }))) return;
    deleteDoc(doc(db, 'plans', p.id)).then(() => toast('Plan deleted')).catch((e) => toast.error(friendlyError(e)));
  };

  const toggleVisible = (p) => updateDoc(doc(db, 'plans', p.id), { active: p.active === false }).catch((e) => toast.error(friendlyError(e)));

  return (
    <>
      <PageHeader title="Plans and pricing" subtitle="Change prices, limits and features whenever you like. Changes apply immediately."
        actions={!usingDefaults && <button className="btn-primary" onClick={() => setEditing({ plan: { ...NEW_PLAN_TEMPLATE, _key: 'new', order: plans.length + 1 }, isNew: true })}><Plus size={16} /> New plan</button>} />

      {usingDefaults && (
        <div className="mb-5 flex flex-wrap items-center gap-4 rounded-xl bg-amber-50 p-5 ring-1 ring-amber-200">
          <DatabaseZap className="text-amber-700" />
          <div className="min-w-0 flex-1 text-sm text-amber-900">
            <p className="font-bold">The three starter plans are not saved yet</p>
            <p>Right now the site shows built-in Basic, Advance and Premium plans. Save them to your database to start editing prices, limits and features.</p>
          </div>
          <button className="btn-primary" disabled={seeding} onClick={seed}>{seeding && <Spinner />} Save starter plans</button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((p) => {
          const using = rests?.filter((r) => r.planId === p.id).length ?? 0;
          return (
            <div key={p.id} className={cn('card flex flex-col p-5', p.active === false && 'opacity-70')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-extrabold">{p.name}</h3>
                  <p className="mt-0.5 text-sm text-slate-500">{p.tagline}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {p.popular && <Badge tone="brand">Most chosen</Badge>}
                  {p.active === false && <Badge tone="gray"><EyeOff size={12} /> Hidden</Badge>}
                  {p.id === settings.defaultPlanId && <Badge tone="blue">Default</Badge>}
                </div>
              </div>
              <p className="mt-4 font-display text-3xl font-extrabold">{formatPrice(settings.currency, p.priceMonthly)}<span className="text-sm font-semibold text-slate-500"> / month</span></p>
              {p.priceYearly > 0 && <p className="text-sm text-slate-500">{formatPrice(settings.currency, p.priceYearly)} / year</p>}
              <ul className="my-4 flex-1 space-y-1.5 text-[13px]">
                {LIMITS.map((l) => <li key={l.key} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-brand" />{limitText(p, l.key) || `No ${l.noun}`}</li>)}
                {FEATURES.map((ft) => <li key={ft.key} className={cn('flex gap-2', !p.features?.[ft.key] && 'text-slate-400')}>{p.features?.[ft.key] ? <Check size={15} className="mt-0.5 shrink-0 text-brand" /> : <Minus size={15} className="mt-0.5 shrink-0" />}{ft.label}</li>)}
              </ul>
              <p className="mb-3 text-xs font-semibold text-slate-500">{using} restaurants on this plan</p>
              {!usingDefaults && (
                <div className="flex gap-2">
                  <button className="btn-dark flex-1" onClick={() => setEditing({ plan: { ...p, _key: p.id }, isNew: false })}><Pencil size={15} /> Edit</button>
                  <button className="btn-ghost" onClick={() => toggleVisible(p)} aria-label="Show or hide plan"><EyeOff size={16} /></button>
                  <button className="btn-danger" onClick={() => remove(p)} aria-label="Delete plan"><Trash2 size={16} /></button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {editing && <PlanModal key={editing.plan._key} plan={editing.plan} isNew={editing.isNew} existingIds={plans.map((p) => p.id)} onClose={() => setEditing(null)} />}
    </>
  );
}
