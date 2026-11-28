import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { Download, Image as ImageIcon, Lock, Printer } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { useRestaurantPlan } from '../../context/useRestaurantPlan';
import QrImg from '../../components/QrImg';
import { PageHeader, Spinner, useToast } from '../../components/ui';
import { downloadDataUrl, makeQrCard, qrDataUrl } from '../../lib/qr';
import { friendlyError, menuUrl } from '../../lib/utils';

export default function QrPage() {
  const { restaurant: r } = useAuth();
  const { settings } = usePlatform();
  const P = useRestaurantPlan(r);
  const toast = useToast();
  const base = menuUrl(r.slug, settings);
  const color = (P.has('customTheme') && r.brandColor) || settings.brandColor || '#e4572e';
  const maxTables = P.limit('maxTables');
  const [tables, setTables] = useState(r.tableCount || 0);
  const [busy, setBusy] = useState('');

  useEffect(() => setTables(r.tableCount || 0), [r.tableCount]);

  const cardFor = (url, badge) =>
    makeQrCard({ url, title: r.name, badge, color, logo: r.logo, caption: 'Scan to see our menu' });

  const downloadCard = async (url, badge, name) => {
    setBusy(name);
    try { downloadDataUrl(await cardFor(url, badge), `${name}.png`); } catch { toast.error('Could not create the image. Try again.'); }
    setBusy('');
  };

  const downloadPlain = async () => downloadDataUrl(await qrDataUrl(base, { size: 1200 }), `${r.slug}-qr.png`);

  const saveTables = async () => {
    const n = Math.max(0, Math.floor(Number(tables) || 0));
    if (maxTables !== -1 && n > maxTables) return toast.error(`Your plan allows up to ${maxTables} table QR codes.`);
    try { await updateDoc(doc(db, 'restaurants', r.id), { tableCount: n }); toast('Tables saved'); } catch (e) { toast.error(friendlyError(e)); }
  };

  const downloadAll = async () => {
    setBusy('all');
    try {
      for (let i = 1; i <= r.tableCount; i++) {
        downloadDataUrl(await cardFor(`${base}?t=${i}`, `Table ${i}`), `${r.slug}-table-${i}.png`);
        await new Promise((res) => setTimeout(res, 350));
      }
    } catch { toast.error('Something went wrong while creating the images.'); }
    setBusy('');
  };

  return (
    <>
      <PageHeader title="QR codes" subtitle="Print these and place them where guests sit or order." />

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="card flex flex-col items-center p-6 text-center">
          <div className="rounded-2xl p-3 ring-1 ring-slate-200"><QrImg value={base} size={220} color="#0c1f1e" /></div>
          <p className="mt-4 font-display text-lg font-bold">Main menu</p>
          <p className="mt-0.5 break-all text-xs text-slate-500">{base}</p>
          <div className="mt-5 grid w-full gap-2">
            <button className="btn-primary" disabled={busy === 'main'} onClick={() => downloadCard(base, '', `${r.slug}-menu-card`)}>
              {busy === 'main' ? <Spinner /> : <ImageIcon size={16} />} Download print card
            </button>
            <button className="btn-ghost" onClick={downloadPlain}><Download size={16} /> QR code only</button>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-display text-lg font-bold">Table QR codes</h2>
          {!P.has('tableQr') ? (
            <div className="mt-3 flex items-start gap-3 rounded-xl bg-slate-50 p-4">
              <Lock size={20} className="mt-0.5 text-slate-400" />
              <div className="text-sm">
                <p className="font-semibold">One QR per table is not in your plan</p>
                <p className="mt-0.5 text-slate-500">Orders arrive tagged with the table number, so your staff know where to serve. <Link to="/app/billing" className="font-semibold text-brand">Upgrade plan</Link></p>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-1 text-sm text-slate-500">Orders sent from these codes show the table number in WhatsApp.</p>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <div>
                  <label className="label">Number of tables {maxTables !== -1 && <span className="font-normal text-slate-400">(max {maxTables})</span>}</label>
                  <input className="input w-40" type="number" min="0" max={maxTables === -1 ? undefined : maxTables} value={tables} onChange={(e) => setTables(e.target.value)} />
                </div>
                <button className="btn-dark" onClick={saveTables}>Save</button>
                {r.tableCount > 0 && (
                  <>
                    <button className="btn-ghost" onClick={() => window.print()}><Printer size={16} /> Print all</button>
                    <button className="btn-ghost" onClick={downloadAll} disabled={busy === 'all'}>{busy === 'all' ? <Spinner /> : <Download size={16} />} Download all</button>
                  </>
                )}
              </div>

              <div className="print-area mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: r.tableCount || 0 }, (_, i) => i + 1).map((n) => (
                  <div key={n} className="print-card rounded-xl border border-slate-200 p-3 text-center">
                    <p className="font-display font-extrabold">{r.name}</p>
                    <QrImg value={`${base}?t=${n}`} size={150} className="mx-auto my-2" />
                    <p className="font-display text-lg font-extrabold" style={{ color }}>Table {n}</p>
                    <button className="no-print mt-1.5 text-xs font-semibold text-slate-500 hover:text-brand" onClick={() => downloadCard(`${base}?t=${n}`, `Table ${n}`, `${r.slug}-table-${n}`)}>Download</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
