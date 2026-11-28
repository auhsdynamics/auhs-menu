import { useState } from 'react';
import { cn } from '../lib/utils';

// Chart colors follow a fixed order (blue, orange, aqua) that stays readable
// for color-blind viewers. Every chart also prints its numbers, so color is never the only clue.
export const SERIES = ['#257de0', '#f47230', '#00b894', '#6a4ce2'];
const GRID = '#e7e7e7';

const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};
export const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '')}k` : String(Math.round(n)));

/* ---------- vertical bars (one series, one color) ---------- */
export function BarChart({ data, height = 190, format = (v) => v.toLocaleString(), color = 'rgb(var(--brand))', labelEvery = 1, ariaLabel }) {
  const [hi, setHi] = useState(null);
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const ticks = [0, max / 2, max];
  const barsH = height - 26;

  return (
    <div className="relative" role="img" aria-label={ariaLabel}>
      <div className="relative" style={{ height: barsH, marginLeft: 38 }}>
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t" style={{ bottom: `${(t / max) * 100}%`, borderColor: GRID }}>
            <span className="absolute -left-[38px] -translate-y-1/2 text-[11px] text-slate-500">{compact(t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-[3px] sm:gap-1.5">
          {data.map((d, i) => (
            <div
              key={i}
              tabIndex={0}
              onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} onFocus={() => setHi(i)} onBlur={() => setHi(null)}
              aria-label={`${d.label}: ${format(d.value)}`}
              className="relative flex h-full flex-1 items-end outline-none"
            >
              <div
                className="w-full rounded-t-[4px] transition-[filter,opacity]"
                style={{ height: `${Math.max(d.value ? 1.5 : 0, (d.value / max) * 100)}%`, background: color, opacity: hi === null || hi === i ? 1 : 0.45, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35)' }}
              />
              {hi === i && (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-xl">
                  {d.label}: {format(d.value)}{d.sub && <span className="block font-normal text-white/60">{d.sub}</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex gap-[3px] sm:gap-1.5" style={{ marginLeft: 38 }}>
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center text-[11px] text-slate-500">{i % labelEvery === 0 ? d.label : ''}</span>
        ))}
      </div>
    </div>
  );
}

/* ---------- horizontal bars with the value written at the end ---------- */
export function HBar({ data, format = (v) => v.toLocaleString(), color = 'rgb(var(--brand))' }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{d.label}</span>
            <span className="shrink-0 font-semibold">{format(d.value)}{d.sub && <span className="ml-1.5 text-xs font-normal text-slate-500">{d.sub}</span>}</span>
          </div>
          <div className="mt-1 h-2.5 rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, (d.value / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---------- donut with a legend that carries the numbers ---------- */
export function Donut({ data, centerLabel, centerValue, format = (v) => v.toLocaleString() }) {
  const [hi, setHi] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Share of orders by type">
          <circle cx="70" cy="70" r={R} fill="none" stroke="#f1f1f1" strokeWidth="18" />
          {total > 0 && data.map((d, i) => {
            const len = (d.value / total) * C;
            const gap = data.filter((x) => x.value > 0).length > 1 ? 3 : 0;
            const el = (
              <circle
                key={d.label} cx="70" cy="70" r={R} fill="none" stroke={SERIES[i % SERIES.length]} strokeWidth={hi === i ? 21 : 18}
                strokeDasharray={`${Math.max(0, len - gap)} ${C}`} strokeDashoffset={-acc}
                onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} className="cursor-pointer transition-all"
              />
            );
            acc += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-2xl font-extrabold leading-none">{hi !== null ? format(data[hi].value) : centerValue}</p>
            <p className="mt-1 text-xs text-slate-500">{hi !== null ? data[hi].label : centerLabel}</p>
          </div>
        </div>
      </div>
      <ul className="min-w-[150px] flex-1 space-y-2.5">
        {data.map((d, i) => (
          <li key={d.label} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} className={cn('flex items-center justify-between gap-3 text-sm', hi !== null && hi !== i && 'opacity-50')}>
            <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-[3px]" style={{ background: SERIES[i % SERIES.length] }} />{d.label}</span>
            <span className="font-semibold">{format(d.value)} <span className="font-normal text-slate-500">({total ? Math.round((d.value / total) * 100) : 0}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- 24 hour strip (one hue, light to dark) ---------- */
export function HourStrip({ values }) {
  const [hi, setHi] = useState(null);
  const max = Math.max(1, ...values);
  const fmt = (h) => `${((h + 11) % 12) + 1}${h >= 12 ? 'pm' : 'am'}`;
  const peak = values.indexOf(Math.max(...values));
  return (
    <div>
      <div className="grid grid-cols-12 gap-1 sm:grid-cols-24" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
        {values.map((v, h) => (
          <div
            key={h} tabIndex={0} onMouseEnter={() => setHi(h)} onMouseLeave={() => setHi(null)} onFocus={() => setHi(h)} onBlur={() => setHi(null)}
            aria-label={`${fmt(h)}: ${v} orders`}
            className="relative h-14 rounded-[4px] outline-none ring-offset-1 focus-visible:ring-2 focus-visible:ring-ink"
            style={{ background: v ? `rgb(var(--brand) / ${0.14 + 0.86 * (v / max)})` : '#f1f1f1' }}
          >
            {hi === h && <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-white shadow-xl">{fmt(h)}: {v} orders</div>}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-slate-500"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
      {values[peak] > 0 && <p className="mt-3 text-sm text-slate-600">Busiest hour: <b>{fmt(peak)} to {fmt((peak + 1) % 24)}</b> with {values[peak]} orders.</p>}
    </div>
  );
}

/* ---------- tiny trend line for KPI cards ---------- */
export function Spark({ values, color = 'rgb(var(--brand))', height = 36 }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1), W = 100;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${height - 3 - (v / max) * (height - 8)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="h-9 w-full" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
