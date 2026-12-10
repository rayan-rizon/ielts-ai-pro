import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SubscriptionTab } from '@/features/institution/components/tabs/SubscriptionTab';

const institution = { id: 'school', status: 'active', currency: 'USD' };
const quote = {
  tier: 'pro',
  months: 1,
  quantity: 45,
  currency: 'USD',
  amount_minor: 40455,
  pricing_kind: 'bulk',
  unit_amount: 8.99,
  standard_unit_amount: 9.99,
  bonus_seats: 0,
  total_seats: 45,
  next_offer: { quantity: 50, unit_amount: 8.49, bonus_seats: 5 },
};

const renderTab = (props) =>
  render(
    <SubscriptionTab
      institution={institution}
      purchase={{ tier: 'pro', months: 1, quantity: props.quote?.quantity ?? 10 }}
      setPurchase={props.setPurchase ?? vi.fn()}
      live={{ quote: props.quote ?? null, quoting: false, error: '', retry: vi.fn() }}
      onCheckout={props.onCheckout ?? vi.fn()}
      busy={false}
    />
  );

describe('Institution bulk offers on Buy seats', () => {
  it('marks the free-seat thresholds on the seat presets before a quote exists', () => {
    renderTab({});
    expect(screen.getByRole('button', { name: /50 seats.*\+5 free/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /100 seats.*\+10 free/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue to payment/ })).toBeDisabled();
  });
  it('shows the total and pays from the summary once priced', () => {
    const onCheckout = vi.fn();
    renderTab({ quote, onCheckout });
    expect(screen.getByRole('button', { name: /Continue to payment\s*\$404\.55/ })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));
    expect(onCheckout).toHaveBeenCalled();
  });
  it('changes seats with the stepper and keeps typed numbers in range', () => {
    const setPurchase = vi.fn();
    renderTab({ setPurchase });
    fireEvent.click(screen.getByRole('button', { name: 'One seat more' }));
    expect(setPurchase).toHaveBeenLastCalledWith({ tier: 'pro', months: 1, quantity: 11 });
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '' } });
    expect(setPurchase).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '99999' } });
    expect(setPurchase).toHaveBeenLastCalledWith({ tier: 'pro', months: 1, quantity: 10000 });
  });

  it('shows the saving and offers the next threshold', () => {
    const setPurchase = vi.fn();
    renderTab({ quote, setPurchase });
    expect(screen.getByText('Save 10%')).toBeInTheDocument();
    expect(screen.getByText('Get 5 free seats')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Use 50' });
    fireEvent.click(next);
    expect(setPurchase).toHaveBeenCalledWith({ tier: 'pro', months: 1, quantity: 50 });
  });

  it('counts free seats in the quote breakdown', () => {
    renderTab({
      quote: {
        ...quote,
        quantity: 100,
        amount_minor: 79900,
        unit_amount: 7.99,
        bonus_seats: 10,
        total_seats: 110,
        next_offer: null,
      },
    });
    const summary = screen.getByRole('complementary', { name: 'Order summary' });
    expect(summary).toHaveTextContent('Seats100');
    expect(summary).toHaveTextContent('+10 free');
    expect(screen.queryByRole('button', { name: /Use \d+/ })).not.toBeInTheDocument();
  });
});
