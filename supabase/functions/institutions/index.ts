import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@22.6.0';
import {
  getCorsHeaders,
  handleCorsPrelight,
  validateCsrfProtection,
  checkRateLimit,
} from '../_shared/security.ts';
import { quoteInstitutionSeats } from '../_shared/institutionPricing.ts';
import {
  attachRenewal,
  assignRenewal,
  isUuid,
  type InviteRow,
} from '../_shared/institutionRenewal.ts';
import { getInstitutionHistory } from '../_shared/institutionHistory.ts';
import { BKASH_ACTIONS, bkashRequest, paymentPathError } from '../_shared/institutionBkash.ts';
import { sendPilotReadyEmail } from '../_shared/institutionPilotEmail.ts';
import {
  deliverInvitation as deliverInvitationEmail,
  hashToken,
  newInvitationToken,
  type InvitationRow,
} from '../_shared/institutionInvitations.ts';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || 'unconfigured');
const frontend = (Deno.env.get('FRONTEND_URL') || 'https://www.ieltsai.pro').replace(/\/$/, '');
const json = (value: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
export { hashToken };
async function rpc(actor: string, action: string, data: Record<string, unknown>) {
  const { data: result, error } = await db.rpc('institution_action', {
    p_actor: actor,
    p_action: action,
    p_data: data,
  });
  if (error) throw error;
  return result;
}
async function createInvitation(actor: string, action: string, data: Record<string, unknown>) {
  const raw = newInvitationToken();
  const result = await rpc(actor, action, { ...data, token_hash: await hashToken(raw) });
  return deliverInvitation(result, raw);
}
function deliverInvitation(
  result: InvitationRow,
  raw: string,
  options: { pilotSeats?: number } = {}
) {
  return deliverInvitationEmail({ db, frontend }, result, raw, options);
}
// Invites one row at a time, paced for email dispatch; each reservation has its own transaction.
type InviteTarget = { actor: string; institution_id: unknown; order_id: unknown };
async function inviteRows(target: InviteTarget, rows: InviteRow[]) {
  const results = [];
  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, 600));
    const email = String(row.email || '')
      .trim()
      .toLowerCase();
    if (seen.has(email)) {
      results.push({ email, error: 'Duplicate email' });
      continue;
    }
    seen.add(email);
    try {
      const result = await createInvitation(target.actor, 'invite', {
        institution_id: target.institution_id,
        order_id: target.order_id,
        email,
        name: String(row.name || '').slice(0, 160),
      });
      results.push({ email, ...result });
    } catch (error) {
      results.push({
        email,
        error: String((error as { message?: string }).message || 'Invitation failed'),
      });
    }
  }
  return results;
}
// Join codes are shared in class groups: 8 characters without look-alikes (0/O, 1/I).
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newJoinCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => JOIN_CODE_ALPHABET[b % JOIN_CODE_ALPHABET.length]).join('');
}
async function createJoinLink(actor: string, data: Record<string, unknown>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: link, error } = await db.rpc('institution_join_link_manage', {
      p_actor: actor,
      p_action: 'create',
      p_data: { ...data, code: newJoinCode() },
    });
    if (!error) return link;
    if (error.code !== '23505') throw error;
  }
  throw new Error('Could not create a join link; try again');
}
async function joinRequest(actor: string, action: string, data: Record<string, unknown>) {
  if (action === 'join_link_create') return createJoinLink(actor, data);
  const [fn, op] =
    action === 'join_link_revoke'
      ? ['institution_join_link_manage', 'revoke']
      : ['institution_join', action === 'join' ? 'join' : 'preview'];
  const { data: result, error } = await db.rpc(fn, { p_actor: actor, p_action: op, p_data: data });
  if (error) throw error;
  return result;
}
const BATCH_ACTIONS: Record<string, string> = {
  batch_save: 'save',
  batch_archive: 'archive',
  batch_assign: 'assign',
};
type BatchCall = { actor: string; op: string; data: Record<string, unknown> };
async function batchRequest({ actor, op, data }: BatchCall) {
  const { data: result, error } = await db.rpc('institution_batch', {
    p_actor: actor,
    p_action: op,
    p_data: data,
  });
  if (error) throw error;
  return result;
}
// Puts freshly invited students into a batch; invited seats are unique per email.
type Placement = { actor: string; institutionId: unknown; emails: string[]; batchId: unknown };
async function placeInvited({ actor, institutionId, emails, batchId }: Placement) {
  if (!isUuid(batchId) || !emails.length) return;
  const { data: seats, error } = await db
    .from('institution_seats')
    .select('id')
    .eq('institution_id', institutionId)
    .eq('status', 'invited')
    .in(
      'recipient_email',
      emails.map((email) => email.trim().toLowerCase())
    );
  if (error) throw error;
  if (seats?.length)
    await batchRequest({
      actor,
      op: 'assign',
      data: {
        institution_id: institutionId,
        batch_id: batchId,
        seat_ids: seats.map((seat: { id: string }) => seat.id),
      },
    });
}
const PURCHASE_ACTIONS = new Set(['price', 'quote', 'checkout', 'bkash_order']);
// What the owner needs to pay a taka order with bKash, and whether a payment is already in.
const bkashOrder = (order: Record<string, unknown>) => ({
  order_id: order.id,
  amount_minor: order.amount_minor,
  currency: order.currency,
  created_at: order.created_at,
  submitted: Boolean(order.manual_reference),
});
const JOIN_ACTIONS = new Set(['join_preview', 'join', 'join_link_create', 'join_link_revoke']);
Deno.serve(async (req) => {
  const headers = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return handleCorsPrelight(req);
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, headers);
  if (!validateCsrfProtection(req).valid)
    return json({ error: 'Request validation failed' }, 403, headers);
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser(token);
  if (authError || !user) return json({ error: 'Sign in to continue' }, 401, headers);
  if (!user.email_confirmed_at) return json({ error: 'Verify your email first' }, 403, headers);
  if (!checkRateLimit(`institution:${user.id}`, { maxRequests: 60, windowMs: 60000 }).allowed)
    return json({ error: 'Please try again shortly' }, 429, headers);
  try {
    const { action, data = {} } = await req.json();
    const actor = user.id;
    if (typeof action !== 'string') throw new Error('Operation required');
    if (
      action === 'applications_list' ||
      action === 'application_approve' ||
      action === 'application_decline'
    ) {
      const raw = newInvitationToken();
      const { data: result, error } = await db.rpc('institution_application_admin', {
        p_actor: actor,
        p_action:
          action === 'applications_list'
            ? 'list'
            : action === 'application_approve'
              ? 'approve'
              : 'decline',
        p_data: {
          ...data,
          ...(action === 'application_approve' ? { token_hash: await hashToken(raw) } : {}),
        },
      });
      if (error) throw error;
      if (action === 'applications_list') {
        const all = result.entries || [];
        const entries = all.slice(0, 25);
        const last = entries[entries.length - 1];
        return json(
          {
            data: {
              entries,
              pending_count: result.pending_count,
              next_cursor:
                all.length > 25 ? { cursor_id: last.id, cursor_date: last.created_at } : null,
            },
          },
          200,
          headers
        );
      }
      let delivery: { url?: string; delivery_error?: string | null } = {};
      if (result.invitation && !result.already_reviewed) {
        try {
          delivery = await deliverInvitation(result.invitation, raw, {
            pilotSeats: Number(result.pilot_seats) || 0,
          });
        } catch {
          delivery = {
            delivery_error:
              'The institution was approved, but invitation delivery needs attention. Open the institution and resend the owner invitation.',
          };
        }
      }
      if (result.self_serve && !result.already_reviewed && action === 'application_approve')
        delivery = {
          delivery_error: await sendPilotReadyEmail({
            ownerEmail: result.owner_email,
            institutionName: result.institution_name,
            institutionId: result.application.institution_id,
            pilotSeats: Number(result.pilot_seats) || 0,
            frontend,
          }).catch(() => 'Approved, but the email to the owner failed.'),
        };
      return json(
        {
          data: {
            application: result.application,
            already_reviewed: !!result.already_reviewed,
            pilot_seats: Number(result.pilot_seats) || 0,
            self_serve: !!result.self_serve,
            ...delivery,
          },
        },
        200,
        headers
      );
    }
    if (JOIN_ACTIONS.has(action))
      return json({ data: await joinRequest(actor, action, data) }, 200, headers);
    if (action === 'claim_request') {
      const { data: claim, error: claimError } = await db.rpc('institution_application_claim', {
        p_actor: actor,
      });
      if (claimError) throw claimError;
      return json({ data: claim }, 200, headers);
    }
    if (action === 'progress') {
      const { data: result, error } = await db.rpc('institution_progress', {
        p_actor: actor,
        p_data: { institution_id: data.institution_id },
      });
      if (error) throw error;
      return json({ data: result }, 200, headers);
    }
    if (action in BATCH_ACTIONS)
      return json(
        { data: await batchRequest({ actor, op: BATCH_ACTIONS[action], data }) },
        200,
        headers
      );
    if (action === 'history')
      return json({ data: await getInstitutionHistory(db, actor, data) }, 200, headers);
    // Accept is always bound to Supabase's verified address, never a client-supplied identity.
    if (action === 'accept') {
      if (typeof data.token !== 'string' || data.token.length > 200)
        throw new Error('Invalid invitation');
      const { data: invite, error } = await db
        .from('institution_invitations')
        .select('email')
        .eq('token_hash', await hashToken(data.token))
        .maybeSingle();
      if (error) throw error;
      if (!invite || invite.email.toLowerCase() !== user.email?.toLowerCase())
        return json({ error: 'Sign in with the invited email address' }, 403, headers);
      const result = await rpc(actor, 'accept', { token_hash: await hashToken(data.token) });
      return json({ data: result }, 200, headers);
    }
    if (action in BKASH_ACTIONS)
      return json(
        { data: await bkashRequest({ db, actor, op: BKASH_ACTIONS[action], data }) },
        200,
        headers
      );
    if (PURCHASE_ACTIONS.has(action)) {
      const detail = await rpc(actor, 'detail', { institution_id: data.institution_id });
      const institution = detail.institution;
      if (institution.status !== 'active') throw new Error('Institution is not active');
      const { data: flag, error: flagError } = await db
        .from('system_settings')
        .select('value')
        .eq('key', 'institution_enabled')
        .single();
      if (flagError || flag.value !== true)
        throw new Error('Institution purchases are not enabled');
      const { data: rules, error } = await db
        .from('institution_pricing')
        .select('*')
        .eq('enabled', true);
      if (error) throw error;
      const quote = quoteInstitutionSeats(
        rules || [],
        institution,
        String(data.tier),
        Number(data.months),
        Number(data.quantity)
      );
      // A price preview while the owner edits the order: no order row, no history entry.
      if (action === 'price') return json({ data: quote }, 200, headers);
      const pathError = paymentPathError(action, institution.currency);
      if (pathError) throw new Error(pathError);

      // Request key prevents browser retries from creating multiple payable orders.
      if (typeof data.request_id !== 'string' || !/^[a-f0-9-]{36}$/i.test(data.request_id))
        throw new Error('Purchase request ID required');
      const { data: order, error: orderError } = await db.rpc('institution_prepare_order', {
        p_actor: actor,
        p_id: data.request_id,
        p_institution: institution.id,
        p_quote: quote,
      });
      if (orderError) throw orderError;
      await attachRenewal(
        { db, institutionId: institution.id, orderId: order.id },
        data.renew_seat_ids
      );
      if (Date.now() - new Date(order.created_at).getTime() > 24 * 60 * 60 * 1000)
        throw new Error('Quote expired; calculate a new price');
      if (action === 'quote') return json({ data: order.pricing_snapshot }, 200, headers);
      if (action === 'bkash_order') return json({ data: bkashOrder(order) }, 200, headers);
      let customerId = institution.stripe_customer_id;
      if (!customerId) {
        const customer = await stripe.customers.create(
          {
            name: institution.name,
            email: institution.contact_email || institution.owner_email,
            metadata: { institution_id: institution.id },
          },
          { idempotencyKey: `institution-customer:${institution.id}` }
        );
        customerId = customer.id;
        const updated = await db
          .from('institutions')
          .update({ stripe_customer_id: customerId })
          .eq('id', institution.id);
        if (updated.error) throw updated.error;
      }
      const session = await stripe.checkout.sessions.create(
        {
          customer: customerId,
          mode: 'payment',
          invoice_creation: {
            enabled: true,
            invoice_data: {
              metadata: { institution_order_id: order.id, institution_id: institution.id },
            },
          },
          metadata: {
            institution_id: institution.id,
            institution_order_id: order.id,
            purchase_scope: 'institution',
          },
          payment_intent_data: {
            metadata: { institution_id: institution.id, institution_order_id: order.id },
          },
          line_items: [
            {
              price_data: {
                currency: order.currency.toLowerCase(),
                unit_amount: order.amount_minor,
                product_data: {
                  name: `${institution.name}: ${order.quantity} ${order.tier} seats (${order.months} month access)${order.bonus_quantity > 0 ? ` + ${order.bonus_quantity} bonus seats` : ''}`,
                },
              },
              quantity: 1,
            },
          ],
          success_url: `${frontend}/institution?tab=billing&institution=${institution.id}&checkout=success`,
          cancel_url: `${frontend}/institution?tab=subscription&institution=${institution.id}`,
        },
        { idempotencyKey: `institution-order:${order.id}` }
      );
      const updated = await db
        .from('institution_orders')
        .update({ checkout_session_id: session.id })
        .eq('id', order.id);
      if (updated.error) throw updated.error;
      return json({ data: { url: session.url, order_id: order.id } }, 200, headers);
    }
    if (action === 'import') {
      if (!Array.isArray(data.rows) || data.rows.length < 1 || data.rows.length > 50)
        throw new Error('Import 1–50 rows at a time');
      await rpc(actor, 'detail', { institution_id: data.institution_id });
      const results = await inviteRows(
        { actor, institution_id: data.institution_id, order_id: data.order_id },
        data.rows as InviteRow[]
      );
      const sent = results.filter((row) => !('error' in row && row.error)).map((row) => row.email);
      await placeInvited({
        actor,
        institutionId: data.institution_id,
        emails: sent,
        batchId: data.batch_id,
      });
      return json({ data: { results } }, 200, headers);
    }
    if (action === 'renew_assign') {
      if (!isUuid(data.order_id)) throw new Error('Order required');
      await rpc(actor, 'detail', { institution_id: data.institution_id });
      const result = await assignRenewal({
        db,
        institutionId: String(data.institution_id),
        orderId: String(data.order_id),
      });
      return json({ data: result }, 200, headers);
    }
    if (action === 'invite' || action === 'invite_owner') {
      const result = await createInvitation(actor, action, data);
      if (action === 'invite')
        await placeInvited({
          actor,
          institutionId: data.institution_id,
          emails: [String(data.email || '')],
          batchId: data.batch_id,
        });
      return json({ data: result }, 200, headers);
    }
    if (action === 'update' && data.logo_url && !/^https:\/\//.test(data.logo_url))
      throw new Error('Logo must use an HTTPS URL');
    const allowed = new Set([
      'list',
      'detail',
      'create',
      'update',
      'enable',
      'pricing',
      'grant',
      'cancel',
      'revoke',
      'extend',
      'release',
      'correct',
      'reconcile_refund',
      'user_access',
    ]);
    if (!allowed.has(action)) throw new Error('Unknown operation');
    return json({ data: await rpc(actor, action, data) }, 200, headers);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : String((error as { message?: string }).message || 'Institution operation failed');
    console.error('[institutions] operation failed', message);
    return json(
      { error: message },
      (error as { code?: string }).code === '42501' ? 403 : 400,
      headers
    );
  }
});
