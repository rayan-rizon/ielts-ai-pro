// The top-level tier includes institution seats. Only individually purchased
// plans belong in billing. Keep web billing first when both sources are paid.
export function webBillingProfile(profile) {
  if (!profile?.personal_subscription) return profile;
  const web = profile.personal_subscription;
  const paid =
    web.subscription_tier !== 'free' &&
    (!web.subscription_end_date || Date.parse(web.subscription_end_date) > Date.now());
  if (paid) return { ...profile, ...web };
  return {
    ...profile,
    subscription_tier: 'free',
    subscription_end_date: null,
    stripe_subscription_id: null,
    cancel_at_period_end: false,
  };
}

export function billingProfile(profile) {
  const web = webBillingProfile(profile);
  const store = profile?.store_subscription;
  if (!store || web.subscription_tier !== 'free') return web;
  return { ...web, subscription_tier: store.tier, subscription_end_date: store.expires_at };
}

export function manualCheckoutStatus({ data, error }, authId) {
  if (error || !authId) return 'unverified';
  if (data?.auth_id !== authId) return 'unverified';
  if (!data.personal_subscription || !Object.hasOwn(data, 'store_subscription'))
    return 'unverified';
  return billingProfile(data).subscription_tier === 'free' ? 'ready' : 'manage';
}

export function storeManagement(store) {
  if (store === 'app_store') {
    return { name: 'App Store', url: 'https://apps.apple.com/account/subscriptions' };
  }
  return {
    name: 'Google Play',
    url: 'https://play.google.com/store/account/subscriptions?package=pro.ieltsai.mobile',
  };
}
