import { parseStoreProducts, storeAccess, type StoreItem } from './storeAccess.ts';

export function revenueCatConfig() {
  const key = Deno.env.get('MOBILE_STORE_API_KEY');
  const project = Deno.env.get('MOBILE_STORE_PROJECT');
  const webhook = Deno.env.get('MOBILE_STORE_WEBHOOK_AUTH');
  if (!key || !project) return null;
  if (!webhook) return null;
  return {
    key,
    project,
    webhook,
    environment: Deno.env.get('MOBILE_STORE_ENVIRONMENT') === 'sandbox' ? 'sandbox' : 'production',
    sandboxCustomers: new Set(
      (Deno.env.get('MOBILE_STORE_SANDBOX_CUSTOMERS') ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(isStoreIdentifier)
    ),
    products: parseStoreProducts(Deno.env.get('MOBILE_STORE_PRODUCTS')),
  };
}

type Config = NonNullable<ReturnType<typeof revenueCatConfig>>;
const origin = 'https://api.revenuecat.com';

async function fetchStorePage(config: Config, path: string, next: string) {
  const url = new URL(next, origin);
  if (url.origin !== origin || url.pathname !== path) {
    throw new Error('Invalid store pagination');
  }
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${config.key}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Store lookup failed (${response.status})`);
  return storePage(await response.json());
}

function storePage(result: { items?: StoreItem[]; next_page?: string | null }) {
  if (!Array.isArray(result.items)) {
    throw new Error('Incomplete store response');
  }
  if (result.items.some((item) => item === null || typeof item !== 'object')) {
    throw new Error('Invalid store item');
  }
  return { items: result.items, next: result.next_page ?? null };
}

async function listCustomerResource(config: Config, customer: string, resource: string) {
  const path = `/v2/projects/${encodeURIComponent(config.project)}/customers/${encodeURIComponent(
    customer
  )}/${resource}`;
  let next: string | null = `${path}?environment=${config.environment}&limit=100`;
  const items: StoreItem[] = [];
  for (let page = 0; next && page < 15; page += 1) {
    const result = await fetchStorePage(config, path, next);
    items.push(...result.items);
    next = result.next;
  }
  if (next) throw new Error('Incomplete store pagination');
  return items;
}

export async function loadStoreAccess(config: Config, customer: string) {
  // App Review and TestFlight use sandbox receipts. Route only the designated
  // test accounts to sandbox when the same binary uses the production backend.
  const environment = config.sandboxCustomers.has(customer) ? 'sandbox' : config.environment;
  const customerConfig = { ...config, environment };
  const [subscriptions, purchases] = await Promise.all([
    listCustomerResource(customerConfig, customer, 'subscriptions'),
    listCustomerResource(customerConfig, customer, 'purchases'),
  ]);
  return storeAccess({ ...customerConfig, customer, subscriptions, purchases });
}

const identifier = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export const isStoreIdentifier = (value: unknown): value is string =>
  typeof value === 'string' && identifier.test(value);

export function webhookCustomers(event: Record<string, unknown>) {
  const aliases = [event.aliases, event.transferred_from, event.transferred_to].flatMap((value) =>
    Array.isArray(value) ? value : []
  );
  return [
    ...new Set(
      [event.app_user_id, event.original_app_user_id, ...aliases].filter(isStoreIdentifier)
    ),
  ];
}
