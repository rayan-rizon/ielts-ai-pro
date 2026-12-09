const DAY = 86400000;

function daysSince(value, now) {
  return Math.max(0, Math.floor((now - new Date(value).getTime()) / DAY));
}

function shortDate(value) {
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

// Admin-only: the list carries owner_invitation for institutions whose owner has not joined.
export function ownerPending(institution) {
  return institution.status === 'active' && !institution.owner_auth_id;
}

export function ownerInviteSummary(institution, now = Date.now()) {
  const invitation = institution.owner_invitation;
  if (!invitation || new Date(invitation.expires_at).getTime() <= now) {
    return 'Owner invitation expired or missing. Open and resend it.';
  }
  const age = daysSince(invitation.first_sent_at, now);
  const parts = [age === 0 ? 'invited today' : `invited ${age} ${age === 1 ? 'day' : 'days'} ago`];
  if (invitation.reminder_count > 0) {
    parts.push(
      `${invitation.reminder_count} ${invitation.reminder_count === 1 ? 'reminder' : 'reminders'} sent`
    );
  }
  parts.push(`expires ${shortDate(invitation.expires_at)}`);
  if (invitation.delivery_error) parts.push('last email failed');
  return `Owner has not joined: ${parts.join(' · ')}`;
}
