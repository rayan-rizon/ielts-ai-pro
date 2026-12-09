// Admin-only: the institutions list carries owner_invitation while the owner has not joined.
const DAY = 86400000;

function daysSince(value, now) {
  return Math.max(0, Math.floor((now - new Date(value).getTime()) / DAY));
}

function shortDate(value) {
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function ownerPending(institution) {
  return institution.status === 'active' && !institution.owner_auth_id;
}

function inviteLive(institution, now) {
  const invitation = institution.owner_invitation;
  return Boolean(invitation) && new Date(invitation.expires_at).getTime() > now;
}

// One short status for the institutions table.
export function ownerStatus(institution, now = Date.now()) {
  if (institution.owner_auth_id) return { tone: 'ok', label: 'Owner joined' };
  if (institution.status !== 'active') return { tone: 'neutral', label: 'No owner' };
  return inviteLive(institution, now)
    ? { tone: 'warn', label: 'Invite sent' }
    : { tone: 'fault', label: 'Invite expired' };
}

// The detail line for an owner who has not joined yet.
export function ownerInviteSummary(institution, now = Date.now()) {
  if (!inviteLive(institution, now)) {
    return 'No working invitation. Resending gives the owner 30 more days.';
  }
  const invitation = institution.owner_invitation;
  const age = daysSince(invitation.first_sent_at, now);
  const parts = [age === 0 ? 'Invited today' : `Invited ${age} ${age === 1 ? 'day' : 'days'} ago`];
  if (invitation.reminder_count > 0) {
    parts.push(
      `${invitation.reminder_count} ${invitation.reminder_count === 1 ? 'reminder' : 'reminders'} sent`
    );
  }
  parts.push(`expires ${shortDate(invitation.expires_at)}`);
  if (invitation.delivery_error) parts.push('last email failed');
  return parts.join(' · ');
}
