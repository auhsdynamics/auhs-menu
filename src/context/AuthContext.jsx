import { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { auth, db, isConfigured, PROJECT_OWNER_EMAIL } from '../lib/firebase';
import { usePlatform } from './PlatformContext';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const { settings } = usePlatform();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [authReady, setAuthReady] = useState(!isConfigured);
  const [profileReady, setProfileReady] = useState(true);

  useEffect(() => {
    if (!isConfigured) return;
    let unsubP = () => {};
    let unsubR = () => {};
    const unsubA = onAuthStateChanged(auth, (u) => {
      unsubP(); unsubR();
      setUser(u);
      if (!u) {
        setProfile(null); setRestaurant(null); setProfileReady(true); setAuthReady(true);
        return;
      }
      setProfileReady(false);
      setAuthReady(true);
      // restaurant document id is the owner's uid
      const isProjectOwner = u.email?.toLowerCase() === PROJECT_OWNER_EMAIL;
      unsubP = onSnapshot(
        doc(db, 'users', u.uid),
        (s) => {
          const storedProfile = s.exists() ? { id: s.id, ...s.data() } : null;
          setProfile(isProjectOwner
            ? { ...(storedProfile || {}), id: u.uid, name: 'Project Owner', email: u.email, role: 'superadmin', status: 'approved' }
            : storedProfile);
          setProfileReady(true);
        },
        () => {
          setProfile(isProjectOwner
            ? { id: u.uid, name: 'Project Owner', email: u.email, role: 'superadmin', status: 'approved' }
            : null);
          setProfileReady(true);
        }
      );
      unsubR = onSnapshot(
        doc(db, 'restaurants', u.uid),
        (s) => setRestaurant(s.exists() ? { id: s.id, ...s.data() } : null),
        () => setRestaurant(null)
      );
    });
    return () => { unsubA(); unsubP(); unsubR(); };
  }, []);

  // Only approved accounts may log in. Pending or rejected ones are signed straight back out.
  const login = async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
    const uid = cred.user.uid;
    let status = normalizedEmail === PROJECT_OWNER_EMAIL ? 'approved' : 'approved';
    let reason = '';
    try {
      const u = await getDoc(doc(db, 'users', uid));
      const data = u.exists() ? u.data() : {};
      status = normalizedEmail === PROJECT_OWNER_EMAIL || data.role === 'superadmin' ? 'approved' : data.status || 'approved';
      if (status === 'rejected') {
        const r = await getDoc(doc(db, 'restaurants', uid));
        reason = r.exists() ? r.data().rejectReason || '' : '';
      }
    } catch { /* if the profile cannot be read, the normal guards still apply */ }
    if (status !== 'approved') {
      await signOut(auth);
      const e = new Error(status === 'rejected' ? `Your registration was not approved.${reason ? ` Reason: ${reason}` : ''}` : 'Your registration is waiting for approval. You can log in as soon as it is approved.');
      e.code = status === 'rejected' ? 'account/rejected' : 'account/pending';
      throw e;
    }
    return cred;
  };
  const logout = () => signOut(auth);
  const resetPassword = (email) => sendPasswordResetEmail(auth, email);

  const signup = async ({ name, email, password, restaurantName, slug, phone }) => {
    const taken = await getDocs(query(collection(db, 'restaurants'), where('slug', '==', slug), limit(1)));
    if (!taken.empty) throw new Error('This menu link is already taken. Try a different restaurant name.');
    const requireApproval = settings.requireApproval !== false;
    const status = requireApproval ? 'pending' : 'approved';
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;
    await setDoc(doc(db, 'users', uid), { name, email, role: 'client', status, createdAt: serverTimestamp() });
    await setDoc(doc(db, 'restaurants', uid), {
      ownerId: uid,
      name: restaurantName,
      slug,
      description: '',
      logo: '',
      phone,
      address: '',
      brandColor: '',
      currency: settings.currency || 'Rs.',
      languageMode: 'en',
      menuTheme: 'light',
      tableCount: 0,
      approval: status,
      approvedAt: null,
      marketplaceOn: false,
      cuisines: [],
      city: '',
      area: '',
      coverImage: '',
      ratingSum: 0,
      ratingCount: 0,
      mpClicks: 0,
      featured: false,
      acceptingOrders: true,
      orderTypes: { dinein: true, takeaway: true, delivery: false },
      taxPercent: 0,
      servicePercent: 0,
      deliveryFee: 0,
      freeDeliveryAbove: 0,
      minOrder: 0,
      prepTime: 20,
      hoursEnabled: false,
      orderCount: 0,
      planId: settings.defaultPlanId || 'basic',
      paidUntil: null,
      active: true,
      views: 0,
      orderClicks: 0,
      createdAt: serverTimestamp(),
    });
    if (requireApproval) await signOut(auth); // they must wait for the super admin
    return { pending: requireApproval };
  };

  // a signed-in user only counts as "in" when the account is approved
  const approved = Boolean(profile) && (profile.role === 'superadmin' || (profile.status || 'approved') === 'approved');

  useEffect(() => {
    if (user && profile && !approved) signOut(auth).catch(() => {});
  }, [user, profile, approved]);

  const value = {
    user: approved ? user : null, profile: approved ? profile : null, restaurant: approved ? restaurant : null,
    loading: !authReady || (Boolean(user) && !profileReady),
    isAdmin: approved && profile?.role === 'superadmin',
    login, logout, signup, resetPassword,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
