import { endingSoon } from './setupProgress';

const emailOf = (seat) => String(seat.recipient_email || '').toLowerCase();

// Active seats ending within the window (not already ended) whose students have no renewal waiting.
export function renewableSeats(seats = [], now = Date.now()) {
  const waiting = new Set(
    seats
      .filter((s) => s.status === 'waiting')
      .flatMap((s) => [s.user_auth_id, emailOf(s)].filter(Boolean))
  );
  return endingSoon(seats, 14, now).filter(
    (s) =>
      new Date(s.access_until).getTime() > now &&
      !waiting.has(s.user_auth_id) &&
      !waiting.has(emailOf(s))
  );
}

// Checkout prefill: one seat per student, on the plan most of them have now.
export function renewalPurchase(seats, orders = []) {
  const tierOf = new Map(orders.map((o) => [o.id, o.tier]));
  const premium = seats.filter((s) => tierOf.get(s.order_id) === 'premium').length;
  return {
    tier: premium > seats.length / 2 ? 'premium' : 'pro',
    months: 1,
    quantity: Math.max(1, seats.length),
  };
}

// Paid orders that renew students who have not been invited into them yet.
export function pendingRenewals(orders = []) {
  return orders.filter(
    (o) =>
      ['paid', 'complimentary'].includes(o.status) &&
      Array.isArray(o.renewal_seat_ids) &&
      o.renewal_seat_ids.length > 0 &&
      !o.renewal_invited_at
  );
}

export const studentLabel = (seat) => seat.recipient_name || seat.recipient_email || 'Student';
