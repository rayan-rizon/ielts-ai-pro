// One-click renewal: checkout records which ending students an order renews, and after payment
// those students are invited into the new order once. The database validates and claims.

// deno-lint-ignore no-explicit-any
type Db = { rpc: (fn: string, args: Record<string, unknown>) => any };

export interface RenewalOrder {
  db: Db;
  institutionId: string;
  orderId: string;
}

export type InviteRow = { email?: unknown; name?: unknown };
type InviteResult = { email: string; error?: string };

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

// Not one invitation created: give the claim back so the owner can try again.
export async function inviteRenewingStudents(
  order: RenewalOrder,
  inviteRows: (rows: InviteRow[]) => Promise<InviteResult[]>
) {
  const students = (await call(order, 'institution_renewal_claim', orderArgs(order))) || [];
  const results = await inviteRows(students as InviteRow[]);
  if (!results.some((result) => !result.error))
    await call(order, 'institution_renewal_release', orderArgs(order));
  return results;
}
