export type Store = 'app_store' | 'play_store';
export type StorePlan = 'pro_monthly' | 'premium_monthly' | 'pro_quarterly' | 'premium_quarterly';
type Tier = 'pro' | 'premium';

export type StoreItem = {
  store?: string;
  environment?: string;
  original_customer_id?: string;
  customer_id?: string;
  ownership?: string;
  product_id?: string;
  status?: string;
  purchased_at?: number;
  gives_access?: boolean;
  pending_payment?: boolean;
  current_period_ends_at?: number;
  ends_at?: number;
};

const plans: Record<StorePlan, { tier: Tier; quarterly: boolean }> = {
  pro_monthly: { tier: 'pro', quarterly: false },
  premium_monthly: { tier: 'premium', quarterly: false },
  pro_quarterly: { tier: 'pro', quarterly: true },
  premium_quarterly: { tier: 'premium', quarterly: true },
};

export function parseStoreProducts(value?: string): Record<string, StorePlan> {
  const entries = Object.entries(JSON.parse(value ?? '{}'));
  const apple = entries.filter(([key]) => key.startsWith('app_store:'));
  const google = entries.filter(([key]) => key.startsWith('play_store:'));
  validateCatalog(apple);
  if (google.length) validateCatalog(google);
  if (entries.some(([key]) => !/^(app_store|play_store):prod[a-zA-Z0-9_]+$/.test(key))) {
    throw new Error('Invalid store product map');
  }
  return Object.fromEntries(entries) as Record<string, StorePlan>;
}

function validateCatalog(products: [string, unknown][]) {
  const mapped = new Set(products.map(([, plan]) => plan));
  if (products.length !== 4 || !Object.keys(plans).every((plan) => mapped.has(plan))) {
    throw new Error('Store products are incomplete');
  }
}

function threeMonthsAfter(purchasedAt: number) {
  const result = new Date(purchasedAt);
  const day = result.getUTCDate();
  result.setUTCMonth(result.getUTCMonth() + 3, 1);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result.getTime();
}

function accessExpiry(item: StoreItem, isOneTime: boolean, quarterly: boolean) {
  if (isOneTime) {
    if (item.store !== 'app_store' || !quarterly) return 0;
    if (item.status !== 'owned') return 0;
    return threeMonthsAfter(item.purchased_at ?? NaN);
  }
  if (item.gives_access !== true || item.pending_payment === true) return 0;
  // ends_at can contain an explicit grace-period end. The normal period
  // boundary remains the fallback for subscriptions that will renew.
  return item.ends_at ?? item.current_period_ends_at ?? 0;
}

type AccessContext = {
  customer: string;
  environment: string;
  products: Record<string, StorePlan>;
};
type Access = { store: Store; tier: Tier; expires_at: string };

function verifiedPlan(item: StoreItem, context: AccessContext) {
  if (item.environment !== context.environment || item.ownership !== 'purchased') return;
  // A restore on another IELTS account must never inherit the first buyer's access.
  if (item.customer_id !== context.customer || item.original_customer_id !== context.customer)
    return;
  return plans[context.products[`${item.store}:${item.product_id}`]];
}

function verifiedAccess(
  item: StoreItem,
  context: AccessContext,
  oneTime: boolean
): Access | undefined {
  const { store } = item;
  if (store !== 'app_store' && store !== 'play_store') return;
  const plan = verifiedPlan(item, context);
  if (!plan) return;
  const expiry = new Date(accessExpiry(item, oneTime, plan.quarterly));
  if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= 0) return;
  return { store, tier: plan.tier, expires_at: expiry.toISOString() };
}

export function storeAccess({
  subscriptions,
  purchases,
  ...context
}: AccessContext & { subscriptions: StoreItem[]; purchases: StoreItem[] }) {
  const best = new Map<string, Access>();
  function record(item: StoreItem, oneTime: boolean) {
    const grant = verifiedAccess(item, context, oneTime);
    if (!grant) return;
    const key = `${grant.store}:${grant.tier}`;
    if (grant.expires_at > (best.get(key)?.expires_at ?? '')) {
      best.set(key, grant);
    }
  }
  subscriptions.forEach((item) => record(item, false));
  purchases.forEach((item) => record(item, true));
  return [...best.values()];
}
