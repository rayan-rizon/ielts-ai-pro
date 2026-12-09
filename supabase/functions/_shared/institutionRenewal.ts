// One-click renewal: checkout records which ending students an order renews, and after payment
// the database gives those same students the new seats directly. Students are not asked again.

// deno-lint-ignore no-explicit-any
type Db = { rpc: (fn: string, args: Record<string, unknown>) => any };

export interface RenewalOrder {
  db: Db;
  institutionId: string;
  orderId: string;
}

export type InviteRow = { email?: unknown; name?: unknown };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_RENEWALS = 1000;

export const isUuid = (value: unknown) => UUID.test(String(value));

// Missing means "not a renewal"; anything else must be a bounded list of seat ids.
export function renewalSeatIds(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_RENEWALS)
    throw new Error('Invalid students to renew');
  if (!value.every(isUuid)) throw new Error('Invalid students to renew');
  return value.map(String);
}

const orderArgs = ({ institutionId, orderId }: RenewalOrder) => ({
  p_institution: institutionId,
  p_order: orderId,
});

async function call(order: RenewalOrder, fn: string, args: Record<string, unknown>) {
  const { data, error } = await order.db.rpc(fn, args);
  if (error) throw error;
  return data;
}

export async function attachRenewal(order: RenewalOrder, seatIds: unknown) {
  const ids = renewalSeatIds(seatIds);
  if (!ids.length) return;
  await call(order, 'institution_renewal_attach', { ...orderArgs(order), p_seats: ids });
}

// Assigns the paid order's seats to the renewing students now (the reconcile job does it too).
export async function assignRenewal(order: RenewalOrder) {
  return (await call(order, 'institution_renewal_assign', orderArgs(order))) as {
    assigned: number;
    skipped: number;
    already_done?: boolean;
  };
}
