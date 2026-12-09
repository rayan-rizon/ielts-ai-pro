// Institution invitation links and emails, shared by the institutions function (invites, owner
// approval) and the daily scheduled-emails job (owner reminders). Only token hashes are stored.
import { sendEmail } from './resend.ts';
import { getInstitutionInvitationTemplate } from './templates.ts';

// Structural client type, so both supabase-js builds used by Edge Functions fit.
// deno-lint-ignore no-explicit-any
type Db = { from: (table: string) => any; rpc: (fn: string, args: Record<string, unknown>) => any };

export interface InvitationRow {
  id: string;
  email: string;
  institution_id: string;
  kind: 'owner' | 'student';
  expires_at: string;
}

// Where invitation links point and how they are recorded.
export interface InvitationContext {
  db: Db;
  frontend: string;
}

interface DeliveryOptions {
  reminder?: boolean;
  pilotSeats?: number;
}

export async function hashToken(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function newInvitationToken() {
  return crypto.randomUUID() + crypto.randomUUID();
}

function deliveryErrorFor(email: Awaited<ReturnType<typeof sendEmail>>) {
  if ('error' in email && email.error)
    return 'Email delivery failed; share the invitation link instead';
  if ('skipped' in email && email.skipped)
    return 'Invitation email is disabled; share the invitation link instead';
  return null;
}

async function sendInvitation(
  { db, frontend }: InvitationContext,
  invitation: InvitationRow,
  raw: string,
  options: DeliveryOptions
) {
  const url = `${frontend}/institution/accept?token=${encodeURIComponent(raw)}`;
  const { data: institution, error: institutionError } = await db
    .from('institutions')
    .select('name')
    .eq('id', invitation.institution_id)
    .single();
  if (institutionError || !institution) throw new Error('Could not load invitation institution');
  const template = getInstitutionInvitationTemplate({
    email: invitation.email,
    invitationUrl: url,
    kind: invitation.kind,
    institutionName: institution.name,
    expiresAt: invitation.expires_at,
    reminder: options.reminder,
    pilotSeats: options.pilotSeats,
  });
  const dispatch = await sendEmail({
    to: invitation.email,
    type: 'institution_invitation',
    ...template,
    idempotencyKey: `institution-invite:${invitation.id}`,
  });
  const deliveryError = deliveryErrorFor(dispatch);
  const delivered = await db
    .from('institution_invitations')
    .update({
      sent_at: deliveryError ? null : new Date().toISOString(),
      delivery_error: deliveryError,
    })
    .eq('id', invitation.id);
  if (delivered.error) throw delivered.error;
  return { url, deliveryError, dispatch };
}

export async function deliverInvitation(
  context: InvitationContext,
  invitation: InvitationRow,
  raw: string,
  options: DeliveryOptions = {}
) {
  const { url, deliveryError } = await sendInvitation(context, invitation, raw, options);
  return { invitation_id: invitation.id, url, delivery_error: deliveryError };
}

// Day-2 and day-5 reminders for owners who have not opened their workspace. The database decides
// what is due and refuses a second reminder for the same step, so a retried run sends nothing twice.
export async function sendInstitutionOwnerReminders(context: InvitationContext) {
  const { db } = context;
  const { data: due, error } = await db.rpc('institution_owner_reminders_due', {});
  if (error) throw new Error(`Could not load institution owner reminders: ${error.message}`);
  const dispatches: Awaited<ReturnType<typeof sendEmail>>[] = [];
  for (const row of (due || []) as { invitation_id: string; pilot_seats: number }[]) {
    const raw = newInvitationToken();
    const { data: invitation, error: reissueError } = await db.rpc(
      'institution_owner_reminder_reissue',
      { p_invitation: row.invitation_id, p_token_hash: await hashToken(raw) }
    );
    if (reissueError) {
      dispatches.push({ error: reissueError.message });
      continue;
    }
    if (!invitation?.id) continue;
    const { dispatch } = await sendInvitation(context, invitation, raw, {
      reminder: true,
      pilotSeats: row.pilot_seats,
    });
    dispatches.push(dispatch);
  }
  return dispatches;
}
