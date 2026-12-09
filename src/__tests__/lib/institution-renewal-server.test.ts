import { describe, it, expect, vi } from 'vitest';
import {
  attachRenewal,
  assignRenewal,
  renewalSeatIds,
} from '../../../supabase/functions/_shared/institutionRenewal';

const SEAT = '11111111-1111-4111-8111-111111111111';

function order(responses: Record<string, { data?: unknown; error?: unknown }> = {}) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const db = {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return { data: null, error: null, ...responses[fn] };
    }),
  };
  return { order: { db, institutionId: 'school', orderId: 'order-1' }, calls };
}

describe('institution renewal (server)', () => {
  it('accepts no list, rejects malformed lists', () => {
    expect(renewalSeatIds(undefined)).toEqual([]);
    expect(renewalSeatIds([SEAT])).toEqual([SEAT]);
    expect(() => renewalSeatIds('x')).toThrow('Invalid students to renew');
    expect(() => renewalSeatIds(['not-a-uuid'])).toThrow('Invalid students to renew');
    expect(() => renewalSeatIds(Array(1001).fill(SEAT))).toThrow('Invalid students to renew');
  });

  it('attaches seats to the order, and skips the call for a plain purchase', async () => {
    const plain = order();
    await attachRenewal(plain.order, undefined);
    expect(plain.calls).toEqual([]);
    const renewing = order();
    await attachRenewal(renewing.order, [SEAT]);
    expect(renewing.calls).toEqual([
      {
        fn: 'institution_renewal_attach',
        args: { p_institution: 'school', p_order: 'order-1', p_seats: [SEAT] },
      },
    ]);
  });

  it('surfaces a database refusal', async () => {
    const refused = order({
      institution_renewal_attach: { error: new Error('Buy at least 2 seats') },
    });
    await expect(attachRenewal(refused.order, [SEAT])).rejects.toThrow('Buy at least 2 seats');
  });

  it('assigns the paid seats to the renewing students without an invitation step', async () => {
    const { order: o, calls } = order({
      institution_renewal_assign: { data: { assigned: 2, skipped: 0 } },
    });
    expect(await assignRenewal(o)).toEqual({ assigned: 2, skipped: 0 });
    expect(calls).toEqual([
      { fn: 'institution_renewal_assign', args: { p_institution: 'school', p_order: 'order-1' } },
    ]);
  });

  it('surfaces an assignment refusal', async () => {
    const { order: o } = order({
      institution_renewal_assign: { error: new Error('Order not found') },
    });
    await expect(assignRenewal(o)).rejects.toThrow('Order not found');
  });
});
