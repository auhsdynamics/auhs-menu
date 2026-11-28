import { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, History, Settings2, ShieldAlert, Store, XCircle } from 'lucide-react';
import { Empty, FullLoader, PageHeader, Tabs } from '../../components/ui';
import { timeAgo, toDate } from '../../lib/utils';
import { useCollection } from './data';

const META = {
  approve: { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-600', group: 'requests' },
  reject: { icon: XCircle, cls: 'bg-red-50 text-red-600', group: 'requests' },
  payment: { icon: Banknote, cls: 'bg-sky-50 text-sky-600', group: 'money' },
  plan: { icon: Settings2, cls: 'bg-amber-50 text-amber-700', group: 'settings' },
  settings: { icon: Settings2, cls: 'bg-amber-50 text-amber-700', group: 'settings' },
  restaurant: { icon: Store, cls: 'bg-brand/10 text-brand', group: 'restaurants' },
  suspend: { icon: ShieldAlert, cls: 'bg-red-50 text-red-600', group: 'restaurants' },
};

export default function Activity() {
  const rows = useCollection('activity');
  const [tab, setTab] = useState('all');

  const list = useMemo(
    () => (rows || []).sort((a, b) => (toDate(b.at)?.getTime() || 0) - (toDate(a.at)?.getTime() || 0)).filter((r) => tab === 'all' || (META[r.type]?.group || 'settings') === tab).slice(0, 200),
    [rows, tab]
  );
  if (!rows) return <FullLoader />;

  return (
    <>
      <PageHeader title="Activity log" subtitle="A record of what you and other admins changed." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All' }, { value: 'requests', label: 'Requests' }, { value: 'money', label: 'Payments' }, { value: 'restaurants', label: 'Restaurants' }, { value: 'settings', label: 'Settings' }]} />
      <div className="mt-4">
        {list.length === 0 ? <Empty icon={History} title="Nothing logged yet" text="Approvals, payments and setting changes will appear here." /> : (
          <ol className="card divide-y divide-slate-100">
            {list.map((a) => {
              const m = META[a.type] || META.settings;
              const I = m.icon;
              return (
                <li key={a.id} className="flex items-start gap-3 px-4 py-3.5">
                  <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${m.cls}`}><I size={16} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{a.text}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{a.by} · {timeAgo(a.at)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}
