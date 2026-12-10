import React from 'react';
import { cn } from '@/lib/cn';
import { MUTED, PANEL } from '@/features/dashboard/components/primitives';
import { LengthChoice, PlanChoice, SeatCount, StepLabel } from '../buy/BuyChoices';
import { clampSeats } from '../../services/seatMath';
import { OrderSummary } from '../buy/OrderSummary';
import { isTaka } from '../institutionUtils';

export function SubscriptionTab({ institution, purchase, setPurchase, live, onCheckout, busy }) {
  const active = institution.status === 'active';
  const locked = busy || !active;
  const update = (change) => setPurchase({ ...purchase, ...change });
  const setSeats = (value) => update({ quantity: clampSeats(value) });
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-labelledby="buy-heading" className={cn(PANEL, 'p-5 sm:p-6')}>
        <h2 id="buy-heading" className="text-base font-extrabold text-foreground">
          Buy student seats
        </h2>
        <p className={cn(MUTED, 'mt-1 text-[13px]')}>
          One seat gives one student full access. Hand out seats within 90 days.
        </p>
        <div className="mt-5 space-y-6">
          <div>
            <StepLabel index={1} id="buy-plan">
              Choose a plan
            </StepLabel>
            <PlanChoice
              value={purchase.tier}
              disabled={locked}
              onChange={(tier) => update({ tier })}
            />
          </div>
          <div>
            <StepLabel index={2} id="buy-length">
              Access length per student
            </StepLabel>
            <LengthChoice
              value={purchase.months}
              disabled={locked}
              onChange={(months) => update({ months })}
            />
          </div>
          <div>
            <StepLabel index={3} id="buy-seats">
              Number of seats
            </StepLabel>
            <SeatCount value={purchase.quantity} disabled={locked} onChange={setSeats} />
          </div>
        </div>
      </section>
      <OrderSummary
        purchase={purchase}
        live={live}
        active={active}
        busy={busy}
        taka={isTaka(institution.currency)}
        onCheckout={onCheckout}
        onChooseQuantity={setSeats}
      />
    </div>
  );
}

export default SubscriptionTab;
