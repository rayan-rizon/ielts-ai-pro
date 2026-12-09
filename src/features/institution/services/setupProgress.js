// Where an institution is on its way from approval to students practising, and the next move.
const USABLE = ['paid', 'complimentary'];

export function seatTotals(seats, orders) {
  const usableOrders = orders.filter((o) => USABLE.includes(o.status));
  const sum = (list, pick) => list.reduce((total, o) => total + pick(o), 0);
  return {
    paid: sum(
      usableOrders.filter((o) => o.source === 'paid'),
      (o) => o.quantity
    ),
    bonus: sum(usableOrders, (o) => o.bonus_quantity || 0),
    free: sum(
      usableOrders.filter((o) => o.source === 'complimentary'),
      (o) => o.quantity
    ),
    total: seats.filter((s) => s.status !== 'revoked').length,
  };
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function ownerStep(institution) {
  const done = Boolean(institution.owner_auth_id);
  return {
    key: 'owner',
    label: 'Owner joined',
    done,
    detail: done
      ? institution.owner_email
      : `Waiting for ${institution.owner_email} to accept the invitation`,
    // Admins resend from the owner notice above the tabs, so the step itself has no button.
    action: null,
  };
}

function seatsStep(totals, admin) {
  const done = totals.total > 0;
  const parts = [];
  if (totals.paid) parts.push(`${totals.paid} paid`);
  if (totals.bonus) parts.push(`${totals.bonus} bonus`);
  if (totals.free) parts.push(`${totals.free} free`);
  return {
    key: 'seats',
    label: 'Seats ready',
    done,
    detail: done
      ? `${plural(totals.total, 'seat')}: ${parts.join(', ')}`
      : admin
        ? 'Grant free seats or wait for the owner to buy'
        : 'Buy seats to give your students access',
    action: done ? null : admin ? 'grant' : 'subscription',
  };
}

function invitedStep(seats) {
  const reached = seats.filter((s) => s.recipient_email).length;
  return {
    key: 'invited',
    label: 'Students invited',
    done: reached > 0,
    detail: reached > 0 ? plural(reached, 'student') : 'Invite by email, CSV or a shared join link',
    action: reached > 0 ? null : 'students',
  };
}

function activeStep(counts) {
  const done = counts.active > 0;
  let detail = 'Starts when a student accepts';
  if (done) detail = `${plural(counts.active, 'student')} using access`;
  else if (counts.waiting) detail = `${counts.waiting} waiting for their own plan to end`;
  else if (counts.invited) detail = `${plural(counts.invited, 'invitation')} not accepted yet`;
  return { key: 'active', label: 'Students active', done, detail, action: null };
}

export function setupSteps({ institution, seats, orders, counts, admin }) {
  const steps = [
    ownerStep(institution),
    seatsStep(seatTotals(seats, orders), admin),
    invitedStep(seats),
    activeStep(counts),
  ];
  const current = steps.findIndex((step) => !step.done);
  return steps.map((step, index) => ({ ...step, current: index === current }));
}

// Allocations a seat can still be handed out from, with how much of each is used.
export function allocationUsage(seats, orders, now = Date.now()) {
  return orders
    .filter((o) => USABLE.includes(o.status) && new Date(o.activation_deadline).getTime() > now)
    .map((o) => {
      const own = seats.filter((s) => s.order_id === o.id && s.status !== 'revoked');
      return {
        order: o,
        total: own.length,
        free: own.filter((s) => s.status === 'available').length,
      };
    });
}

export function endingSoon(seats, days = 14, now = Date.now()) {
  const limit = now + days * 86400000;
  return seats
    .filter((s) => s.status === 'active' && new Date(s.access_until).getTime() <= limit)
    .sort((a, b) => new Date(a.access_until) - new Date(b.access_until));
}
