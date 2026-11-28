import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db, isConfigured } from '../lib/firebase';
import { DEFAULT_PLANS, DEFAULT_SETTINGS, mergeSettings } from '../lib/defaults';
import { applyBrand } from '../lib/utils';

const Ctx = createContext(null);
export const usePlatform = () => useContext(Ctx);

export function PlatformProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [storedPlans, setStoredPlans] = useState(null); // null = not loaded yet
  const [loading, setLoading] = useState(isConfigured);

  useEffect(() => {
    if (!isConfigured) return;
    let s1 = false, s2 = false;
    const done = () => s1 && s2 && setLoading(false);
    const u1 = onSnapshot(
      doc(db, 'settings', 'platform'),
      (snap) => {
        setSettings(mergeSettings(snap.exists() ? snap.data() : {}));
        s1 = true; done();
      },
      () => { s1 = true; done(); }
    );
    const u2 = onSnapshot(
      collection(db, 'plans'),
      (snap) => {
        setStoredPlans(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        s2 = true; done();
      },
      () => { setStoredPlans([]); s2 = true; done(); }
    );
    // never block the site forever on a slow or offline connection
    const t = setTimeout(() => setLoading(false), 5000);
    return () => { u1(); u2(); clearTimeout(t); };
  }, []);

  useEffect(() => {
    applyBrand(settings.brandColor);
    document.title = settings.appName;
    try {
      let link = document.querySelector("link[rel='icon']");
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      if (settings.appLogo) link.href = settings.appLogo;
    } catch { /* ignore */ }
  }, [settings.brandColor, settings.appName, settings.appLogo]);

  const usingDefaults = !storedPlans || storedPlans.length === 0;

  const plans = useMemo(() => {
    const list = usingDefaults ? DEFAULT_PLANS : storedPlans;
    return [...list].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  }, [storedPlans, usingDefaults]);

  const getPlan = (id) => plans.find((p) => p.id === id) || plans[0] || DEFAULT_PLANS[0];

  const value = { settings, plans, getPlan, loading, usingDefaults };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
