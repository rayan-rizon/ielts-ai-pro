// Join link helpers shared by the owner panel and the student join page.
export function normalizeJoinCode(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function joinUrl(code, origin = window.location.origin) {
  return `${origin}/institution/join?code=${code}`;
}

export function joinLinkState(link, now = Date.now()) {
  if (link.revoked_at) return { label: 'Turned off', tone: 'neutral', live: false };
  if (new Date(link.expires_at).getTime() <= now)
    return { label: 'Expired', tone: 'neutral', live: false };
  if (link.used_count >= link.max_uses) return { label: 'Full', tone: 'warn', live: false };
  return { label: 'Active', tone: 'ok', live: true };
}

// The chosen allocation, falling back to the first one that still has free seats.
export function pickAllocation(usable, orderId) {
  return usable.some((o) => o.id === orderId) ? orderId : usable[0].id;
}

// Empty fields mean "every free seat" and "14 days".
export function joinLinkPayload({ orderId, maxUses, days, available }) {
  return {
    order_id: orderId,
    max_uses: Number(maxUses) || available,
    expires_in_days: Number(days) || 14,
  };
}
