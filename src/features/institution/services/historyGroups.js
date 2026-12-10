// Groups history entries for the timeline: by kind of activity and by day.

const KIND_BY_ACTION = {
  pricing: 'pricing',
  quote: 'billing',
  payment: 'billing',
  refund: 'billing',
  reconcile_refund: 'billing',
  grant: 'billing',
  renewal: 'billing',
  invite: 'students',
  accept: 'students',
  cancel: 'students',
  revoke: 'students',
  extend: 'students',
  release: 'students',
  correct: 'students',
};

export const historyKind = (action) => KIND_BY_ACTION[action] || 'institution';

function dayKey(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'unknown' : d.toDateString();
}

export function dayLabel(key, now = new Date()) {
  if (key === 'unknown') return 'Date not recorded';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key === now.toDateString()) return 'Today';
  if (key === yesterday.toDateString()) return 'Yesterday';
  return new Date(key).toLocaleDateString(undefined, { dateStyle: 'full' });
}

// Entries arrive newest first; keep that order inside and across days.
export function groupByDay(entries) {
  const groups = [];
  for (const entry of entries) {
    const key = dayKey(entry.created_at);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.entries.push(entry);
    else groups.push({ key, entries: [entry] });
  }
  return groups;
}

export function timeOfDay(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function actorName(entry) {
  if (!entry.actor_auth_id) return 'Automatic';
  return entry.actor?.full_name || entry.actor?.email || 'Former account';
}

export function actorRole(entry) {
  if (!entry.actor_auth_id) return 'System';
  return entry.actor?.role === 'admin' ? 'Platform admin' : 'Owner';
}
