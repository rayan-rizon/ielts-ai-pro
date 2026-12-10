import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SubscriptionTab } from '@/features/institution/components/tabs/SubscriptionTab';
import { BkashPay } from '@/features/institution/components/buy/BkashPay';
import { money } from '@/features/institution/components/institutionUtils';
import { bkashFormError } from '@/features/institution/services/useBkashOrder';
import { institutionRequest } from '@/features/institution/services/institutions';

vi.mock('@/features/institution/services/institutions', () => ({ institutionRequest: vi.fn() }));

const takaQuote = {
  tier: 'pro',
  months: 1,
  quantity: 10,
  currency: 'BDT',
  amount_minor: 629000,
  pricing_kind: 'bulk',
  unit_amount: 629,
  standard_unit_amount: 699,
  bonus_seats: 0,
  total_seats: 10,
};

describe('Taka pricing in the institution panel', () => {
  it('formats taka as whole ৳ amounts', () => {
    expect(money(629000, 'BDT')).toBe('৳6,290');
    expect(money(40455, 'USD')).toBe('$404.55');
  });

  it('offers bKash instead of Stripe for a taka institution', () => {
    const onCheckout = vi.fn();
    render(
      <SubscriptionTab
        institution={{ id: 'dhaka', status: 'active', currency: 'BDT' }}
        purchase={{ tier: 'pro', months: 1, quantity: 10 }}
        setPurchase={vi.fn()}
        live={{ quote: takaQuote, quoting: false, error: '', retry: vi.fn() }}
        onCheckout={onCheckout}
        busy={false}
      />
    );
    const pay = screen.getByRole('button', { name: /Pay with bKash\s*৳6,290/ });
    expect(screen.queryByText(/Stripe/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue to payment/ })).not.toBeInTheDocument();
    fireEvent.click(pay);
    expect(onCheckout).toHaveBeenCalled();
  });
});

describe('bKash payment dialog', () => {
  beforeEach(() => vi.mocked(institutionRequest).mockReset());

  it('checks the number and TrxID before sending', () => {
    expect(bkashFormError({ sender: '123', reference: 'ABC1234567' })).toMatch(/11-digit/);
    expect(bkashFormError({ sender: '01712345678', reference: 'x' })).toMatch(/TrxID/);
    expect(bkashFormError({ sender: '017-1234-5678', reference: 'abc1234567' })).toBeNull();
  });

  it('creates the order, then submits the cleaned TrxID', async () => {
    vi.mocked(institutionRequest).mockImplementation(async (action) =>
      action === 'bkash_order'
        ? { order_id: 'o1', amount_minor: 629000, currency: 'BDT', submitted: false }
        : { status: 'checking' }
    );
    const onSubmitted = vi.fn();
    render(
      <BkashPay
        open
        onClose={vi.fn()}
        onSubmitted={onSubmitted}
        request={{
          institution_id: 'dhaka',
          tier: 'pro',
          months: 1,
          quantity: 10,
          request_id: 'r1',
        }}
      />
    );
    expect(await screen.findByText('৳6,290')).toBeInTheDocument();
    expect(screen.getByText('01676663311')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('01XXXXXXXXX'), {
      target: { value: '01712345678' },
    });
    fireEvent.change(screen.getByPlaceholderText(/BGH7K2LM9Q/), {
      target: { value: 'bgh7k2lm9q' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit payment' }));
    await waitFor(() => expect(screen.getByText('Payment sent for checking')).toBeInTheDocument());
    expect(institutionRequest).toHaveBeenLastCalledWith('bkash_submit', {
      order_id: 'o1',
      sender: '01712345678',
      reference: 'BGH7K2LM9Q',
    });
    expect(onSubmitted).toHaveBeenCalled();
  });

  it('shows the waiting state for an order already sent', async () => {
    vi.mocked(institutionRequest).mockResolvedValue({
      order_id: 'o1',
      amount_minor: 629000,
      currency: 'BDT',
      submitted: true,
    });
    render(<BkashPay open onClose={vi.fn()} request={{ request_id: 'r2' }} />);
    expect(await screen.findByText('Payment sent for checking')).toBeInTheDocument();
  });
});
