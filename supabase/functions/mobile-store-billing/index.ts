import { timingSafeEqual } from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.112.3';
import {
  isStoreIdentifier,
  loadStoreAccess,
  revenueCatConfig,
  webhookCustomers,
} from './revenueCat.ts';

const response = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function hasWebhookAuth(received: string, expected: string) {
  const encoder = new TextEncoder();
  const actual = encoder.encode(received);
  const secret = encoder.encode(expected);
  return actual.byteLength === secret.byteLength && timingSafeEqual(actual, secret);
}

function adminClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
}

type StoreConfig = NonNullable<ReturnType<typeof revenueCatConfig>>;
type Admin = ReturnType<typeof adminClient>;

async function reconcile(admin: Admin, config: StoreConfig, customer: string) {
  const { data: revision, error } = await admin.rpc('mobile_store_begin_sync', {
    p_customer: customer,
  });
  if (error) throw error;
  if (!revision) return;
  const access = await loadStoreAccess(config, customer);
  const { error: writeError } = await admin.rpc('mobile_store_apply_snapshot', {
    p_customer: customer,
    p_revision: revision,
    p_access: access,
  });
  if (writeError) throw writeError;
}

async function authenticatedId(request: Request, admin: Admin) {
  const header = request.headers.get('Authorization') ?? '';
  if (!header.startsWith('Bearer ')) return null;
  const { data, error } = await admin.auth.getUser(header.slice(7));
  return error ? null : (data.user?.id ?? null);
}

const learnerActions = new Set(['account', 'prepare', 'cancel', 'pending', 'sync']);
const tokenActions = new Set(['cancel', 'pending']);

async function learnerAction(request: Request, id: string) {
  const { action, purchaseToken, accountId } = (await request.json()) ?? {};
  if (accountId !== id) {
    throw response(409, {
      error: 'The signed-in account changed.',
      code: 'account_changed',
    });
  }
  if (!learnerActions.has(action)) {
    throw response(400, { error: 'Invalid billing action.' });
  }
  if (!tokenActions.has(action)) return { action, token: null };
  if (!isStoreIdentifier(purchaseToken)) {
    throw response(400, { error: 'Invalid purchase reference.' });
  }
  return { action, token: purchaseToken };
}

async function accountOperation(
  admin: Admin,
  id: string,
  action: string,
  token: string | null = null
) {
  const { data, error } = await admin.rpc('mobile_store_account', {
    p_auth: id,
    p_action: action,
    p_token: token,
  });
  if (error) throw error;
  return data;
}

async function learnerRequest(request: Request, admin: Admin, config: StoreConfig) {
  const id = await authenticatedId(request, admin);
  if (!id) return response(401, { error: 'Sign in to continue.' });
  const { action, token } = await learnerAction(request, id);
  const account = await accountOperation(admin, id, action, token);
  if (!isStoreIdentifier(account?.customerId)) {
    return response(409, {
      error: 'The purchase could not be started.',
      code: account?.error,
    });
  }
  if (action !== 'sync') return response(200, account);
  await reconcile(admin, config, account.customerId);
  return response(200, await accountOperation(admin, id, 'account'));
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return response(405, { error: 'Method not allowed.' });
  }
  try {
    const config = revenueCatConfig();
    if (!config) {
      return response(503, {
        error: 'Store billing is unavailable.',
        code: 'store_unconfigured',
      });
    }
    const admin = adminClient();
    if (!new URL(request.url).pathname.endsWith('/webhook')) {
      return await learnerRequest(request, admin, config);
    }
    if (!hasWebhookAuth(request.headers.get('Authorization') ?? '', config.webhook)) {
      return response(401, { error: 'Invalid webhook authorization.' });
    }

    const { event } = await request.json();
    if (!event?.id || typeof event.type !== 'string') {
      return response(400, { error: 'Invalid webhook.' });
    }
    if (event.type === 'TEST') return response(200, { received: true });
    const customers = webhookCustomers(event);
    await Promise.all(customers.map((customer) => reconcile(admin, config, customer)));
    return response(200, { received: true });
  } catch (error) {
    if (error instanceof Response) return error;
    return response(503, {
      error: 'Store verification is temporarily unavailable.',
      code: 'store_verification',
    });
  }
});
