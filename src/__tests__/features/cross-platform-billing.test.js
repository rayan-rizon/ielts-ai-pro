import { describe, it, expect } from 'vitest';
import {
  billingProfile,
  manualCheckoutStatus,
} from '@/features/subscription/services/billingProfile';
import { storeCheckoutBlock } from '../../../supabase/functions/_shared/checkoutEligibility.ts';

const free = {
  auth_id: 'learner',
  subscription_tier: 'premium',
  personal_subscription: { subscription_tier: 'free', subscription_end_date: null },
  store_subscription: null,
};
const status = (data) => manualCheckoutStatus({ data }, 'learner');

describe('cross-platform checkout', () => {
  it.each(['app_store', 'play_store'])('blocks web purchases with an active %s grant', (store) => {
    const data = { ...free, store_subscription: { store, tier: 'pro', expires_at: '2099-12-01' } };
    expect(billingProfile(data).subscription_tier).toBe('pro');
    expect(status(data)).toBe('manage');
    expect(storeCheckoutBlock({ data, error: null }).status).toBe(409);
  });
  it('keeps web billing primary while retaining a higher mobile entitlement', () => {
    const data = {
      ...free,
      personal_subscription: { subscription_tier: 'pro', subscription_end_date: null },
      store_subscription: { store: 'app_store', tier: 'premium' },
    };
    expect(billingProfile(data).subscription_tier).toBe('pro');
    expect(data.subscription_tier).toBe('premium');
    expect(status(data)).toBe('manage');
  });
  it('does not treat a sponsored seat as a personal purchase', () => {
    expect(status(free)).toBe('ready');
    expect(storeCheckoutBlock({ data: free, error: null })).toBeNull();
  });
  it('does not use an expired web grant or a stale Stripe ID', () => {
    const data = {
      ...free,
      stripe_subscription_id: 'old',
      personal_subscription: { subscription_tier: 'pro', subscription_end_date: '2020-01-01' },
    };
    expect(status(data)).toBe('ready');
    expect(billingProfile(data).stripe_subscription_id).toBeNull();
  });
  it('blocks unverifiable access and mismatched accounts', () => {
    expect(status({ ...free, auth_id: 'other' })).toBe('unverified');
    expect(status(null)).toBe('unverified');
    expect(storeCheckoutBlock({ data: free, error: 'offline' }).status).toBe(503);
    expect(storeCheckoutBlock({ data: {}, error: null }).status).toBe(503);
  });
});
