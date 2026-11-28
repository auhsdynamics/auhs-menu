import { DEFAULT_PLANS } from './defaults';
import { accessInfo, toDate } from './utils';

export const planHas = (plan, key) =>
  Boolean(plan?.features?.[key] ?? DEFAULT_PLANS.find((d) => d.id === plan?.id)?.features?.[key]);

// Why a restaurant is (or is not) shown on the marketplace. `reason` is null when it is listed.
export function listingStatus(r, settings, getPlan) {
  if (!r) return { listed: false, reason: 'none' };
  if (settings.marketplaceEnabled === false) return { listed: false, reason: 'off-platform' };
  const access = accessInfo(r, settings);
  if (access.status !== 'active' && access.status !== 'trial') return { listed: false, reason: 'subscription' };
  if (r.marketplaceOverride === 'deny') return { listed: false, reason: 'blocked' };
  const allowed = r.marketplaceOverride === 'allow' || planHas(getPlan(r.planId), 'marketplace');
  if (!allowed) return { listed: false, reason: 'plan' };
  if (!r.marketplaceOn) return { listed: false, reason: 'owner-off' };
  return { listed: true, reason: null };
}

export const REASONS = {
  'off-platform': 'The marketplace is switched off for the whole platform.',
  subscription: 'Your subscription is not active.',
  blocked: 'The platform admin has hidden this restaurant from the marketplace.',
  plan: 'Your plan does not include the marketplace.',
  'owner-off': 'You switched "Show on marketplace" off.',
};

export const ratingOf = (r) => (r.ratingCount > 0 ? r.ratingSum / r.ratingCount : 0);

// Shrinks the average toward 4.0 when there are only a few ratings, so one 5-star vote
// does not beat a restaurant with 200 ratings.
export const fairRating = (r) => ((r.ratingSum || 0) + 4 * 5) / ((r.ratingCount || 0) + 5);

export function tierOf(r, getPlan) {
  if (r.marketplaceOverride === 'allow' && !planHas(getPlan(r.planId), 'marketplace')) return 0;
  return getPlan(r.planId)?.order ?? 0;
}

export function rankRestaurants(list, getPlan, sort = 'recommended') {
  const arr = [...list];
  const t = (r) => toDate(r.createdAt)?.getTime() || 0;
  const rec = (a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
    tierOf(b, getPlan) - tierOf(a, getPlan) ||
    fairRating(b) - fairRating(a) ||
    (b.orderCount || 0) - (a.orderCount || 0);
  const by = {
    recommended: rec,
    rating: (a, b) => fairRating(b) - fairRating(a) || rec(a, b),
    orders: (a, b) => (b.orderCount || 0) - (a.orderCount || 0) || rec(a, b),
    newest: (a, b) => t(b) - t(a),
  };
  return arr.sort(by[sort] || rec);
}
