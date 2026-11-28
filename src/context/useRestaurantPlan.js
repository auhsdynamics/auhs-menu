import { useMemo } from 'react';
import { usePlatform } from './PlatformContext';
import { accessInfo } from '../lib/utils';
import { DEFAULT_PLANS } from '../lib/defaults';

// Works out the plan, feature switches, limits and subscription status of a restaurant.
export function useRestaurantPlan(restaurant) {
  const { getPlan, settings } = usePlatform();
  return useMemo(() => {
    const plan = getPlan(restaurant?.planId);
    const access = accessInfo(restaurant, settings);
    const usable = access.status === 'active' || access.status === 'trial';
    return {
      plan,
      access,
      usable,
      // a flag missing from an older saved plan falls back to the built-in plan with the same id
      has: (key) => usable && Boolean(plan?.features?.[key] ?? DEFAULT_PLANS.find((d) => d.id === plan?.id)?.features?.[key]),
      // returns max allowed (-1 = unlimited)
      limit: (key) => plan?.limits?.[key] ?? 0,
      canAdd: (key, current) => {
        const l = plan?.limits?.[key] ?? 0;
        return usable && (l === -1 || current < l);
      },
    };
  }, [restaurant, getPlan, settings]);
}
