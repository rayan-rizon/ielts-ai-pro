import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { CreditCard, Gift, Loader2, Lock, PauseCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM, PANEL } from '@/features/dashboard/components/primitives';
import { money, price } from '../institutionUtils';
import { RollingNumber } from '../motion/PanelMotion';
import { EASE_OUT } from '../motion/motionTokens';
import { bonusFor } from '../../services/seatMath';
import { BKASH_ACCOUNT } from '@/features/subscription/services/bkashAccount';
import { nextOffer, savingsPercent } from '../../services/quoteOffers';

const minorFormat = (currency) => (value) => money(Math.round(value), currency);
const POP = {
  initial: { opacity: 0, scale: 0.85 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.85 },
  transition: { type: 'spring', stiffness: 560, damping: 32 },
};
const REVEAL = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.24, ease: EASE_OUT },
};

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[13px]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold text-foreground">{children}</dd>
    </div>
  );
}

function OrderRows({ purchase }) {
  const bonus = bonusFor(purchase.quantity);
  return (
    <dl className="mt-4 space-y-2.5">
      <Row label="Plan">{purchase.tier === 'premium' ? 'Premium' : 'Pro'}</Row>
      <Row label="Access">
        {purchase.months === 1 ? '1 month' : `${purchase.months} months`} each
      </Row>
      <Row label="Seats">
        <span className={NUM}>{purchase.quantity}</span>
        <AnimatePresence initial={false}>
          {bonus > 0 && (
            <m.span
              key={bonus}
              {...POP}
              className="ml-1.5 inline-flex items-center gap-1 rounded-md bg-[rgb(var(--signal-ok)/0.12)] px-1.5 py-0.5 text-[11px] font-bold text-[rgb(var(--signal-ok))]"
            >
              <Gift className="h-3 w-3" aria-hidden="true" />+{bonus} free
            </m.span>
          )}
        </AnimatePresence>
      </Row>
    </dl>
  );
}

function Total({ quote, quoting }) {
  const saved = savingsPercent(quote);
  return (
    <div
      aria-live="polite"
      aria-busy={quoting}
      className="rounded-xl border border-[#ebeaf7] bg-[#f7f7fc] p-4 dark:border-white/[0.07] dark:bg-white/[0.03]"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          Total, paid once
          {quoting && <Loader2 className="h-3 w-3 animate-spin" aria-label="Updating price" />}
        </span>
        <AnimatePresence initial={false}>
          {saved > 0 && (
            <m.span
              key={saved}
              {...POP}
              className={cn(
                NUM,
                'rounded-md bg-[rgb(var(--signal-ok)/0.12)] px-1.5 py-0.5 text-[11px] font-bold text-[rgb(var(--signal-ok))]'
              )}
            >
              Save {saved}%
            </m.span>
          )}
        </AnimatePresence>
      </div>
      <p
        className={cn(
          NUM,
          'mt-2 text-[38px] font-bold leading-none tracking-tight text-foreground'
        )}
      >
        {quote ? (
          <RollingNumber value={quote.amount_minor} format={minorFormat(quote.currency)} />
        ) : (
          <span className="inline-block h-[38px] w-36 animate-pulse rounded-md bg-[#ebeaf5] align-top dark:bg-white/5" />
        )}
      </p>
      <p className={cn(MUTED, 'mt-2 h-4 text-xs')}>
        {quote && (
          <>
            <RollingNumber
              className={NUM}
              value={Math.round(quote.amount_minor / (quote.quantity || 1))}
              format={minorFormat(quote.currency)}
            />{' '}
            per seat
            {saved > 0 && (
              <>
                {' '}
                instead of{' '}
                <span className={cn(NUM, 'line-through')}>
                  {price(quote.standard_unit_amount, quote.currency)}
                </span>
              </>
            )}
          </>
        )}
      </p>
    </div>
  );
}

function offerHeadline(offer) {
  if (offer.bonusSeats > 0) return `Get ${offer.bonusSeats} free seats`;
  return 'Get a lower seat rate';
}

// One tap to the next price step.
function NextStep({ quote, busy, onChooseQuantity }) {
  const offer = nextOffer(quote);
  return (
    <AnimatePresence initial={false}>
      {offer && (
        <m.div key={offer.quantity} {...REVEAL} className="overflow-hidden">
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-[#5a63df]/35 bg-[#5a63df]/[0.03] p-3 dark:bg-[#8f97ff]/[0.04]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5a63df]/10 text-[#4d56cf] dark:bg-[#8f97ff]/15 dark:text-[#c3c7ff]">
              <Gift className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-xs">
              <span className="block font-bold text-foreground">{offerHeadline(offer)}</span>
              <span className={MUTED}>
                with <span className={NUM}>{offer.quantity}</span> seats
                {offer.unitAmount && (
                  <>
                    {' '}
                    at <span className={NUM}>{price(offer.unitAmount, quote.currency)}</span> each
                  </>
                )}
              </span>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => onChooseQuantity(offer.quantity)}
              className="h-8 shrink-0 rounded-lg border border-[#5a63df]/40 bg-white px-2.5 text-xs font-bold text-[#4d56cf] transition-colors hover:bg-[#5a63df] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] active:scale-[0.97] disabled:opacity-50 dark:bg-transparent dark:text-[#c3c7ff]"
            >
              Use {offer.quantity}
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

function PayLabel({ taka }) {
  if (taka)
    return (
      <>
        <img
          src={BKASH_ACCOUNT.logo}
          alt=""
          className="h-5 w-5 rounded bg-white object-contain p-px"
        />
        Pay with bKash
      </>
    );
  return (
    <>
      <CreditCard className="h-4 w-4" aria-hidden="true" />
      Continue to payment
    </>
  );
}

function PayButton({ quote, ready, busy, taka, onCheckout }) {
  return (
    <button
      type="button"
      disabled={!ready || busy}
      onClick={onCheckout}
      className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#5a63df] px-4 text-sm font-bold text-white transition-[background-color,transform,opacity] duration-150 hover:bg-[#4b53cf] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5a63df]/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {busy ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Opening checkout…
        </>
      ) : (
        <>
          <PayLabel taka={taka} />
          {quote && (
            <span className={cn(NUM, 'rounded-md bg-white/15 px-1.5 py-0.5 text-xs')}>
              <RollingNumber value={quote.amount_minor} format={minorFormat(quote.currency)} />
            </span>
          )}
        </>
      )}
    </button>
  );
}

function Unavailable({ active, live }) {
  if (!active)
    return (
      <p className="flex gap-2 text-[13px] text-muted-foreground">
        <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--signal-warn))]" />
        Buying is off while this institution is paused.
      </p>
    );
  return (
    <div className="space-y-2 text-[13px]">
      <p className="text-[rgb(var(--signal-fault))]">{live.error}</p>
      <button
        type="button"
        onClick={live.retry}
        className="inline-flex items-center gap-1.5 font-semibold text-[#4d56cf] dark:text-[#bfc3ff]"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Try again
      </button>
    </div>
  );
}

export function OrderSummary({ purchase, live, active, busy, taka, onCheckout, onChooseQuantity }) {
  const usable = active && !live.error;
  const ready = usable && live.quote && !live.quoting;
  return (
    <aside aria-label="Order summary" className={cn(PANEL, 'p-5 lg:sticky lg:top-6 lg:self-start')}>
      <h2 className="mb-4 text-sm font-extrabold text-foreground">Your order</h2>
      {usable ? (
        <>
          <Total quote={live.quote} quoting={live.quoting} />
          <OrderRows purchase={purchase} />
          {live.quote && (
            <NextStep
              quote={live.quote}
              busy={busy || live.quoting}
              onChooseQuantity={onChooseQuantity}
            />
          )}
        </>
      ) : (
        <>
          <Unavailable active={active} live={live} />
          <OrderRows purchase={purchase} />
        </>
      )}
      <PayButton
        quote={usable ? live.quote : null}
        ready={ready}
        busy={busy}
        taka={taka}
        onCheckout={onCheckout}
      />
      <p className={cn(MUTED, 'mt-3 flex gap-1.5 text-[11px] leading-relaxed')}>
        <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        {taka
          ? 'One-time bKash payment, checked by our team. Nothing renews.'
          : 'Secure one-time payment with Stripe. Nothing renews, and access starts when a student accepts.'}
      </p>
    </aside>
  );
}
