import { describe, it, expect } from 'vitest';
import {
  allocationUsage,
  endingSoon,
  seatTotals,
  setupSteps,
} from '@/features/institution/services/setupProgress';

const institution = { owner_email: 'owner@school.test', owner_auth_id: null };
const zero = { available: 0, invited: 0, waiting: 0, active: 0 };
const pilot = {
  id: 'pilot',
  source: 'complimentary',
  status: 'complimentary',
  quantity: 5,
  bonus_quantity: 0,
  activation_deadline: '2099-01-01T00:00:00Z',
};
const paid = {
  ...pilot,
  id: 'paid',
  source: 'paid',
  status: 'paid',
  quantity: 50,
  bonus_quantity: 5,
};

describe('institution setup progress', () => {
  it('starts at the owner; the resend lives in the owner notice, not the step', () => {
    const steps = setupSteps({ institution, seats: [], orders: [], counts: zero, admin: true });
    expect(steps.map((s) => [s.key, s.done, s.current])).toEqual([
      ['owner', false, true],
      ['seats', false, false],
      ['invited', false, false],
      ['active', false, false],
    ]);
    expect(steps[0].action).toBeNull();
  });

  it('sends an owner without seats to buy them, and admins to grant them', () => {
    const joined = { ...institution, owner_auth_id: 'u' };
    const owner = setupSteps({ institution: joined, seats: [], orders: [], counts: zero });
    expect(owner[1]).toMatchObject({ current: true, action: 'subscription' });
    const admin = setupSteps({
      institution: joined,
      seats: [],
      orders: [],
      counts: zero,
      admin: true,
    });
    expect(admin[1].action).toBe('grant');
  });

  it('describes seats by source and reports invitations still open', () => {
    const seats = [
      { order_id: 'pilot', status: 'invited', recipient_email: 'a@s.test' },
      { order_id: 'pilot', status: 'available' },
      { order_id: 'paid', status: 'revoked' },
    ];
    const steps = setupSteps({
      institution: { ...institution, owner_auth_id: 'u' },
      seats,
      orders: [pilot, paid],
      counts: { ...zero, invited: 1, available: 1 },
    });
    expect(steps[1].detail).toBe('2 seats: 50 paid, 5 bonus, 5 free');
    expect(steps[2]).toMatchObject({ done: true, detail: '1 student' });
    expect(steps[3]).toMatchObject({ current: true, detail: '1 invitation not accepted yet' });
    expect(seatTotals(seats, [pilot, paid]).total).toBe(2);
  });

  it('measures allocation use and lists access ending within 14 days', () => {
    const now = Date.parse('2026-12-10T00:00:00Z');
    const seats = [
      { id: 'a', order_id: 'pilot', status: 'active', access_until: '2026-12-15T00:00:00Z' },
      { id: 'b', order_id: 'pilot', status: 'available' },
      { id: 'c', order_id: 'pilot', status: 'active', access_until: '2027-02-01T00:00:00Z' },
    ];
    expect(allocationUsage(seats, [pilot], now)).toEqual([{ order: pilot, total: 3, free: 1 }]);
    expect(endingSoon(seats, 14, now).map((s) => s.id)).toEqual(['a']);
  });
});
