export function initials(name) {
  const cleaned = (name || '?').replace(/[()]/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

/** Display name without the "(you)" style decorations some rows carry. */
export function memberName(member, fallback = 'Partner') {
  const name = (member?.display_name || '').replace(/[()]/g, '').trim();
  return name || fallback;
}

/**
 * The avatar the student chose in Settings (users.avatar_url). For the current
 * student the live profile wins, so a just-changed avatar shows immediately.
 * Returns null when there is none: callers show initials rather than a
 * generated stand-in that would look like a real choice.
 */
export function getMemberAvatarUrl(member, isMine = false, userProfile = null) {
  return (
    (isMine ? userProfile?.avatar_url || userProfile?.avatar : null) ||
    member?.avatar_url ||
    member?.avatar ||
    null
  );
}

/** First name for use inside sentences ("Waiting for Sadia"). */
export function firstName(member, fallback = 'Partner') {
  const name = memberName(member, '');
  return name ? name.split(/\s+/)[0] : fallback;
}
