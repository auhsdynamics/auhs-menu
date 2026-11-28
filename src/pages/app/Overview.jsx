import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getCountFromServer, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { BellRing, Check, Copy, Eye, Lock, MessageCircle, QrCode, Receipt, Share2, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { useRestaurantPlan } from '../../context/useRestaurantPlan';
import { Badge, PageHeader, StatCard, useToast } from '../../components/ui';
import { Spark } from '../../components/Charts';
import Tilt from '../../components/Tilt';
import { cn, fmtDate, formatPrice, menuUrl, toDate } from '../../lib/utils';

function Usage({ label, used, max }) {
  const unlimited = max === -1;
  const pct = unlimited || !max ? 8 : Math.min(100, (used / max) * 100);
  return (
    <div>
      <div className="flex justify-between text-[13px]">
        <span className="font-semibold">{label}</span>
        <span className="text-slate-500">{used} / {unlimited ? 'Unlimited' : max}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={cn('h-full rounded-full', pct >= 100 ? 'bg-red-500' : 'bg-brand')} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Overview() {
  const { restaurant: r, profile } = useAuth();
  const { settings } = usePlatform();
  const P = useRestaurantPlan(r);
  const toast = useToast();
  const [counts, setCounts] = useState({ cats: 0, items: 0 });
  const [orders, setOrders] = useState([]);
  const url = menuUrl(r.slug, settings);

  useEffect(() => {
    Promise.all([
      getCountFromServer(collection(db, 'restaurants', r.id, 'categories')),
      getCountFromServer(collection(db, 'restaurants', r.id, 'items')),
    ]).then(([c, i]) => setCounts({ cats: c.data().count, items: i.data().count })).catch(() => {});
  }, [r.id]);

  useEffect(() => {
    if (!P.has('liveOrders')) return;
    const qy = query(collection(db, 'restaurants', r.id, 'orders'), orderBy('createdAt', 'desc'), limit(300));
    return onSnapshot(qy, (s) => setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }, [r.id, P.has('liveOrders')]); // eslint-disable-line react-hooks/exhaustive-deps

  const todayStr = new Date().toDateString();
  const today = orders.filter((o) => o.status !== 'cancelled' && toDate(o.createdAt)?.toDateString() === todayStr);
  const waiting = orders.filter((o) => o.status === 'new').length;
  const trend = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return orders.filter((o) => o.status !== 'cancelled' && toDate(o.createdAt)?.toDateString() === d.toDateString()).reduce((s, o) => s + (o.total || 0), 0);
  });

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast('Menu link copied'); } catch { toast.error('Could not copy. Select the link and copy it manually.'); }
  };
  const share = () => (navigator.share ? navigator.share({ title: r.name, url }).catch(() => {}) : copy());

  const checklist = [
    { done: counts.cats > 0 && counts.items > 0, label: 'Add your first categories and dishes', to: '/app/menu' },
    { done: Boolean(r.logo), label: 'Upload your logo', to: '/app/settings' },
    { done: Boolean(r.phone), label: 'Add your WhatsApp number', to: '/app/settings' },
    { done: false, label: 'Download and print your QR code', to: '/app/qr' },
  ];

  const status = P.access;
  const statusBadge = { active: ['green', 'Active'], trial: ['amber', 'Free trial'], expired: ['red', 'Expired'], suspended: ['red', 'Suspended'] }[status.status];

  return (
    <>
      <PageHeader title={`Hello, ${profile?.name?.split(' ')[0] || 'there'}`} subtitle={`Here is how ${r.name} is doing.`} />

      {/* share link */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand/10 text-brand"><QrCode size={20} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-slate-500">Your menu link</p>
          <a href={url} target="_blank" rel="noreferrer" className="block truncate font-semibold text-ink hover:text-brand">{url}</a>
        </div>
        <button onClick={copy} className="btn-ghost btn-sm"><Copy size={15} /> Copy</button>
        <button onClick={share} className="btn-primary btn-sm"><Share2 size={15} /> Share</button>
      </div>

      {P.has('liveOrders') && (
        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_1fr_1.3fr]">
          <Link to="/app/orders" className={cn('card flex items-center gap-4 p-5 transition hover:-translate-y-0.5', waiting > 0 && 'border-sky-300 bg-sky-50')}>
            <span className={cn('grid h-12 w-12 place-items-center rounded-2xl', waiting > 0 ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-500')}><BellRing size={22} /></span>
            <div><p className="font-display text-3xl font-extrabold leading-none">{waiting}</p><p className="mt-1 text-sm font-semibold text-slate-600">{waiting === 1 ? 'new order waiting' : 'new orders waiting'}</p></div>
          </Link>
          <div className="card p-5">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-500"><ShoppingBag size={15} /> Orders today</p>
            <p className="mt-1 font-display text-3xl font-extrabold">{today.length}</p>
          </div>
          <div className="card p-5">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-500"><Receipt size={15} /> Sales today</p>
            <p className="mt-1 font-display text-3xl font-extrabold">{formatPrice(r.currency, today.reduce((s, o) => s + (o.total || 0), 0))}</p>
            <Spark values={trend} />
            <p className="text-xs text-slate-400">Last 7 days</p>
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={UtensilsCrossed} label="Menu items" value={counts.items} sub={`${counts.cats} categories`} />
        {P.has('analytics') ? (
          <>
            <StatCard icon={Eye} label="Menu scans" value={(r.views || 0).toLocaleString()} sub="Total views of your menu" tone="blue" />
            <StatCard icon={MessageCircle} label="Order taps" value={(r.orderClicks || 0).toLocaleString()} sub="Sent to WhatsApp" tone="green" />
          </>
        ) : (
          <div className="card col-span-2 flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><Lock size={18} /></span>
            <div className="text-sm">
              <p className="font-bold">Scan and order analytics</p>
              <p className="text-slate-500">Available on higher plans. <Link to="/app/billing" className="font-semibold text-brand">See plans</Link></p>
            </div>
          </div>
        )}
        <div className="card p-4 sm:p-5">
          <p className="text-[13px] font-semibold text-slate-500">Subscription</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="font-display text-2xl font-extrabold">{P.plan.name}</span>
            {statusBadge && <Badge tone={statusBadge[0]}>{statusBadge[1]}</Badge>}
          </div>
          <p className="mt-1 text-xs text-slate-500">{status.expiresAt ? `${status.status === 'trial' ? 'Trial ends' : 'Renews by'} ${fmtDate(status.expiresAt)}` : ''}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-display text-lg font-bold">Get started</h2>
          <ul className="mt-3 space-y-1">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link to={c.to} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                  <span className={cn('grid h-6 w-6 place-items-center rounded-full text-white', c.done ? 'bg-emerald-500' : 'bg-slate-200')}>{c.done && <Check size={14} />}</span>
                  <span className={cn('text-sm font-medium', c.done && 'text-slate-400 line-through')}>{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="card space-y-4 p-5">
          <h2 className="font-display text-lg font-bold">Plan usage</h2>
          <Usage label="Categories" used={counts.cats} max={P.limit('maxCategories')} />
          <Usage label="Menu items" used={counts.items} max={P.limit('maxItems')} />
          {P.has('tableQr') && <Usage label="Table QR codes" used={r.tableCount || 0} max={P.limit('maxTables')} />}
          <Link to="/app/billing" className="btn-soft btn-sm w-full">Change plan</Link>
        </div>
      </div>
    </>
  );
}
