import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { CreditCard, Gauge, History, LayoutGrid, LogOut, Receipt, Settings as Cog, Store, UserCheck } from 'lucide-react';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { Brand, CompanyLockup, LogoMark } from '../../components/ui';
import MobileNav from '../../components/MobileNav';
import { cn } from '../../lib/utils';

export default function AdminLayout() {
  const { logout, profile } = useAuth();
  const { settings } = usePlatform();
  const [pendingPay, setPendingPay] = useState(0);
  const [pendingReq, setPendingReq] = useState(0);

  useEffect(() => onSnapshot(query(collection(db, 'payments'), where('status', '==', 'pending')), (s) => setPendingPay(s.size), () => {}), []);
  useEffect(() => onSnapshot(query(collection(db, 'restaurants'), where('approval', '==', 'pending')), (s) => setPendingReq(s.size), () => {}), []);

  const nav = [
    { to: '/admin', label: 'Dashboard', icon: Gauge, end: true },
    { to: '/admin/requests', label: 'Requests', icon: UserCheck, badge: pendingReq },
    { to: '/admin/payments', label: 'Payments', icon: Receipt, badge: pendingPay },
    { to: '/admin/restaurants', label: 'Restaurants', icon: Store },
    { to: '/admin/plans', label: 'Plans', icon: LayoutGrid },
    { to: '/admin/activity', label: 'Activity', icon: History },
    { to: '/admin/settings', label: 'Settings', icon: Cog },
  ];

  return (
    <div className="min-h-screen bg-slate-100 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-white/5 bg-gradient-to-b from-[#141b1f] to-[#0c1114] p-4 text-white shadow-[8px_0_30px_-12px_rgba(0,0,0,.5)] lg:flex">
        <Link to="/admin" className="flex items-center gap-2.5 px-2 py-3">
          <Brand name="" size={34} />
          <div className="-ml-2.5 leading-tight">
            <p className="font-display text-lg font-extrabold">{settings.appName}</p>
            <p className="text-[11px] font-semibold text-brand">Super admin</p>
          </div>
        </Link>
        <nav className="mt-6 flex-1 space-y-1">
          {nav.map(({ to, label, icon: I, end, badge }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', isActive ? 'bg-brand text-white shadow-[0_4px_0_0_rgba(0,0,0,.28),0_10px_20px_-8px_rgb(var(--brand)/.6)]' : 'text-white/60 hover:bg-white/10 hover:text-white')}>
              <I size={18} /> <span className="flex-1">{label}</span>
              {badge > 0 && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-brand">{badge}</span>}
            </NavLink>
          ))}
        </nav>
        <a href="/" target="_blank" rel="noreferrer" className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-white/60 hover:bg-white/10"><CreditCard size={17} /> View website</a>
        <button onClick={logout} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-white/50 hover:bg-white/10 hover:text-white"><LogOut size={17} /> Log out</button>
        <p className="mt-2 truncate px-3 text-xs text-white/30">{profile?.email}</p>
        <div className="mt-3 border-t border-white/10 px-3 pt-3"><p className="mb-1.5 text-[10px] text-white/30">Built by</p><CompanyLockup light size={26} /></div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-[#101417] px-4 py-3 text-white lg:hidden">
        <span className="flex items-center gap-2 font-display font-extrabold"><LogoMark size={26} /> Super admin</span>
        <button onClick={logout} aria-label="Log out" className="rounded-lg p-2 text-white/70"><LogOut size={18} /></button>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 lg:py-8 lg:pb-10"><Outlet /></main>

      <MobileNav items={nav} extra={<a href="/" target="_blank" rel="noreferrer" className="btn-ghost"><CreditCard size={16} /> View website</a>} />
    </div>
  );
}
