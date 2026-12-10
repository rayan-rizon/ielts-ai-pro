import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import InstitutionWorkspace from '../../features/institution/components/InstitutionWorkspace';
import {
  pendingRenewals,
  renewableSeats,
  renewalPurchase,
} from '../../features/institution/services/renewal';

const state = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../features/institution/services/institutions', () => ({
  institutionRequest: (...args) => state.request(...args),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const DAY = 86400000;
const NOW = Date.parse('2026-12-10T00:00:00Z');
const at = (days) => new Date(NOW + days * DAY).toISOString();

const seats = [
  {
    id: 'rina',
    order_id: 'pilot',
    recipient_email: 'rina@x.test',
    recipient_name: 'Rina',
    status: 'active',
    access_until: at(3),
    user_auth_id: 'u-rina',
  },
  {
    id: 'karim',
    order_id: 'premium-order',
    recipient_email: 'karim@x.test',
    status: 'active',
    access_until: at(5),
    user_auth_id: 'u-karim',
  },
  {
    id: 'later',
    order_id: 'pilot',
    recipient_email: 'later@x.test',
    status: 'active',
    access_until: at(40),
  },
  {
    id: 'ended',
    order_id: 'pilot',
    recipient_email: 'ended@x.test',
    status: 'active',
    access_until: at(-1),
  },
  {
    id: 'nadia',
    order_id: 'pilot',
    recipient_email: 'nadia@x.test',
    status: 'active',
    access_until: at(6),
    user_auth_id: 'u-nadia',
  },
  {
    id: 'nadia-next',
    order_id: 'pilot',
    recipient_email: 'nadia@x.test',
    status: 'waiting',
    user_auth_id: 'u-nadia',
  },
];
const orders = [
  {
    id: 'pilot',
    tier: 'pro',
    status: 'complimentary',
    source: 'complimentary',
    quantity: 5,
    access_days: 14,
    amount_minor: 0,
    currency: 'USD',
    activation_deadline: at(30),
    created_at: at(-20),
  },
  {
    id: 'premium-order',
    tier: 'premium',
    status: 'paid',
    source: 'paid',
    quantity: 1,
    months: 1,
    amount_minor: 1999,
    currency: 'USD',
    activation_deadline: at(30),
    created_at: at(-20),
  },
];

describe('renewal selection', () => {
  it('offers students ending within 14 days, skipping ended seats and students already renewed', () => {
    expect(renewableSeats(seats, NOW).map((s) => s.id)).toEqual(['rina', 'karim']);
  });
  it('prefills one seat per student on the plan most of them have', () => {
    const chosen = renewableSeats(seats, NOW);
    expect(renewalPurchase(chosen, orders)).toEqual({ tier: 'pro', months: 1, quantity: 2 });
    expect(renewalPurchase([chosen[1]], orders).tier).toBe('premium');
  });
  it('lists only paid renewals not yet invited', () => {
    expect(
      pendingRenewals([
        { id: 'a', status: 'paid', renewal_seat_ids: ['rina'] },
        { id: 'b', status: 'pending', renewal_seat_ids: ['rina'] },
        { id: 'c', status: 'paid', renewal_seat_ids: ['rina'], renewal_invited_at: at(0) },
        { id: 'd', status: 'paid', renewal_seat_ids: [] },
      ]).map((o) => o.id)
    ).toEqual(['a']);
  });
});

const institution = {
  id: 'school',
  name: 'Renew Centre',
  owner_email: 'o@x.test',
  owner_auth_id: 'u-owner',
  currency: 'USD',
  status: 'active',
};
const detail = (extraOrders = []) => ({
  institution,
  seats,
  orders: [...extraOrders, ...orders],
  pricing: [],
  join_links: [],
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  state.request.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('renewal flow in the owner workspace', () => {
  it('Renew opens checkout for the ending students and sends their seats with the purchase', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    state.request.mockImplementation(async (action) => {
      if (action === 'detail') return detail();
      if (action === 'quote')
        return {
          amount_minor: 1998,
          currency: 'USD',
          quantity: 2,
          total_seats: 2,
          bonus_seats: 0,
          pricing_kind: 'default',
        };
      if (action === 'checkout') return { url: 'https://stripe.test/pay' };
      return {};
    });
    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=overview']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Renew 2 students' }));
    const banner = await screen.findByRole('region', { name: 'Renewing students' });
    expect(banner).toHaveTextContent('Renewing 2 students');
    expect(banner).toHaveTextContent('Rina, karim@x.test');
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith(
        'quote',
        expect.objectContaining({
          tier: 'pro',
          months: 1,
          quantity: 2,
          renew_seat_ids: ['rina', 'karim'],
        })
      )
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Continue to payment/ })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith(
        'checkout',
        expect.objectContaining({ renew_seat_ids: ['rina', 'karim'] })
      )
    );
    expect(assign).toHaveBeenCalledWith('https://stripe.test/pay');
    vi.unstubAllGlobals();
  });

  it('after payment the students are renewed automatically, without an invite step', async () => {
    const paid = {
      id: 'renewal',
      tier: 'pro',
      status: 'paid',
      source: 'paid',
      quantity: 2,
      months: 1,
      amount_minor: 1998,
      currency: 'USD',
      activation_deadline: at(90),
      created_at: at(0),
      renewal_seat_ids: ['rina', 'karim'],
      renewal_invited_at: null,
    };
    let done = false;
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    state.request.mockImplementation(async (action) => {
      if (action === 'detail')
        return detail([done ? { ...paid, renewal_invited_at: at(0) } : paid]);
      if (action === 'renew_assign') {
        await gate;
        done = true;
        return { assigned: 2, skipped: 0 };
      }
      return {};
    });
    render(
      <MemoryRouter
        initialEntries={['/institution?institution=school&tab=billing&checkout=success']}
      >
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );
    const progress = await screen.findByRole('region', { name: 'Renewal in progress' });
    expect(progress).toHaveTextContent('Payment received. Renewing 2 students');
    expect(progress).toHaveTextContent('No new invitation is needed');
    expect(within(progress).queryByRole('button', { name: /Invite/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith('renew_assign', {
        institution_id: 'school',
        order_id: 'renewal',
      })
    );
    release();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Renewal in progress' })).not.toBeInTheDocument()
    );
    expect(state.request.mock.calls.filter(([action]) => action === 'renew_assign')).toHaveLength(
      1
    );
  });

  it('offers a retry when finishing the renewal fails', async () => {
    const paid = {
      id: 'renewal',
      tier: 'pro',
      status: 'paid',
      source: 'paid',
      quantity: 1,
      months: 1,
      amount_minor: 999,
      currency: 'USD',
      activation_deadline: at(90),
      created_at: at(0),
      renewal_seat_ids: ['rina'],
      renewal_invited_at: null,
    };
    state.request.mockImplementation(async (action) => {
      if (action === 'detail') return detail([paid]);
      if (action === 'renew_assign') throw new Error('down');
      return {};
    });
    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=overview']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Try now' }));
    await waitFor(() =>
      expect(state.request.mock.calls.filter(([action]) => action === 'renew_assign')).toHaveLength(
        2
      )
    );
  });
});
