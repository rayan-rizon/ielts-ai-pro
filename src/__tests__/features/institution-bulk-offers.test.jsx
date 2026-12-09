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
      quote={props.quote ?? null}
      buy={vi.fn()}
      busy={false}
    />
  );

describe('Institution bulk offers on Buy seats', () => {
  it('lists the free-seat thresholds before a quote exists', () => {
    renderTab({});
    expect(screen.getByText('Bulk offers')).toBeInTheDocument();
    expect(screen.getByText('50+')).toBeInTheDocument();
    expect(screen.getByText('100+')).toBeInTheDocument();
  });

  it('shows the saving and offers the next threshold', () => {
    const setPurchase = vi.fn();
    renderTab({ quote, setPurchase });
    expect(screen.getByText('10%')).toBeInTheDocument();
    expect(
      screen.getByText(/Add 5 more seats to get a \$8\.49 seat rate and 5 free seats/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Use 50 seats/ }));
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
    expect(screen.getByText('100 + 10 free = 110 seats')).toBeInTheDocument();
    expect(screen.getByText(/free seats\s+included/)).toBeInTheDocument();
  });
});
