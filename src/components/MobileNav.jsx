import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '../lib/utils';

// Bottom navigation for phones. Shows 4 main items and puts the rest under "More".
export default function MobileNav({ items, extra }) {
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => setMore(false), [loc.pathname]);

  const tooMany = items.length > 5;
  const primary = tooMany ? items.slice(0, 4) : items;
  const rest = tooMany ? items.slice(4) : [];
  const moreBadge = rest.reduce((s, i) => s + (i.badge || 0), 0);
  const moreActive = rest.some((i) => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)));
  const cols = tooMany ? 'grid-cols-5' : { 4: 'grid-cols-4', 5: 'grid-cols-5' }[items.length] || 'grid-cols-5';

  const Item = ({ to, label, icon: I, end, badge }) => (
    <NavLink to={to} end={end} className={({ isActive }) => cn('relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition', isActive ? 'text-brand' : 'text-slate-500')}>
      {({ isActive }) => (
        <>
          <span className={cn('grid h-7 w-11 place-items-center rounded-full transition', isActive && 'bg-brand/10')}><I size={20} /></span>
          {label}
          {badge > 0 && <span className="absolute right-3 top-1 rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">{badge}</span>}
        </>
      )}
    </NavLink>
  );

  return (
    <>
      <nav className={cn('fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden', cols)}>
        {primary.map((i) => <Item key={i.to} {...i} />)}
        {tooMany && (
          <button onClick={() => setMore(true)} className={cn('relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold', moreActive ? 'text-brand' : 'text-slate-500')}>
            <span className={cn('grid h-7 w-11 place-items-center rounded-full', moreActive && 'bg-brand/10')}><MoreHorizontal size={20} /></span>
            More
            {moreBadge > 0 && <span className="absolute right-3 top-1 rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">{moreBadge}</span>}
          </button>
        )}
      </nav>

      <AnimatePresence>
        {more && (
          <motion.div className="fixed inset-0 z-40 flex items-end bg-ink/50 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)}>
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 320 }} className="w-full rounded-t-3xl bg-white p-4 pb-8" onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
              <div className="grid grid-cols-3 gap-2.5">
                {rest.map(({ to, label, icon: I, end, badge }) => (
                  <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('relative flex flex-col items-center gap-1.5 rounded-2xl p-4 text-xs font-semibold', isActive ? 'bg-brand/10 text-brand' : 'bg-slate-50 text-slate-700')}>
                    <I size={22} /> {label}
                    {badge > 0 && <span className="absolute right-2 top-2 rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">{badge}</span>}
                  </NavLink>
                ))}
              </div>
              {extra && <div className="mt-3 grid gap-2">{extra}</div>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
