import { profileAvatarUrl } from '@/lib/profileAvatar';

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
 * The same picture the student sees for themselves in the sidebar: their chosen avatar, or
 * the generated one seeded from their name. For the current student the live profile wins,
 * so a just-changed avatar shows at once. A member with no name gets null (initials).
 */
const chosenAvatar = (member) => member?.avatar_url || member?.avatar || null;

// A real name seeds the same generated picture the member sees in their own sidebar.
function nameAvatar(member) {
  const name = (member?.display_name || '').trim();
  return name && name !== 'Student' ? profileAvatarUrl({ full_name: name }) : null;
}

export function getMemberAvatarUrl(member, isMine = false, userProfile = null) {
  if (isMine && userProfile) return profileAvatarUrl(userProfile);
  return chosenAvatar(member) || nameAvatar(member);
}

/** First name for use inside sentences ("Waiting for Sadia"). */
export function firstName(member, fallback = 'Partner') {
  const name = memberName(member, '');
  return name ? name.split(/\s+/)[0] : fallback;
}
