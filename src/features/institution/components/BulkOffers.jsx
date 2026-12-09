import React from 'react';
import { Gift, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, MUTED, NUM } from '@/features/dashboard/components/primitives';
import { INSTITUTION_BONUS_TIERS } from '../../../../supabase/functions/_shared/institutionPricing.ts';
import { price } from './institutionUtils';

const BONUS_TIERS_ASCENDING = [...INSTITUTION_BONUS_TIERS].reverse();

// Fixed bonus thresholds; bulk rates come from the price book and show up in each quote.
export function BulkOfferStrip() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-[#e4e2f0] bg-white px-3 py-2 text-[11px] dark:border-white/10 dark:bg-white/[0.02]">
      <span className={cn(MICRO, MUTED, 'text-[10px] font-bold tracking-wider')}>Bulk offers</span>
      <span className="inline-flex items-center gap-1.5 text-foreground">
        <TrendingDown className="h-3.5 w-3.5 text-[#5a63df]" aria-hidden="true" />
        Lower seat rate from 10 seats
      </span>
      {BONUS_TIERS_ASCENDING.map((tier) => (
        <span key={tier.min} className="inline-flex items-center gap-1.5 text-foreground">
          <Gift className="h-3.5 w-3.5 text-[#5a63df]" aria-hidden="true" />
          <span>
            <span className={NUM}>{tier.min}+</span> seats:{' '}
            <span className={cn(NUM, 'font-semibold')}>{tier.seats}</span> free seats
          </span>
        </span>
      ))}
    </div>
  );
}

function savingsPercent(quote) {
  const standard = Number(quote.standard_unit_amount) || 0;
  const unit = Number(quote.unit_amount) || standard;
  return unit < standard ? Math.round((1 - unit / standard) * 100) : 0;
}

function nextOfferText(quote) {
  const next = quote.next_offer;
  if (!next) return null;
  const gains = [];
  const lowerRate = next.unit_amount && Number(next.unit_amount) < Number(quote.unit_amount);
  if (lowerRate) gains.push(`a ${price(next.unit_amount, quote.currency)} seat rate`);
  if (next.bonus_seats > (quote.bonus_seats || 0)) gains.push(`${next.bonus_seats} free seats`);
  if (!gains.length) return null;
  return `Add ${next.quantity - quote.quantity} more seats to get ${gains.join(' and ')}.`;
}

function SavingsLine({ quote, saved }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-foreground">
      {saved > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <TrendingDown className="h-3.5 w-3.5 text-[rgb(var(--signal-ok))]" aria-hidden="true" />
          <span>
            <span className={cn(NUM, 'font-semibold')}>{saved}%</span> below the standard{' '}
            <span className={NUM}>{price(quote.standard_unit_amount, quote.currency)}</span> seat
            rate
          </span>
        </span>
      )}
      {quote.bonus_seats > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <Gift className="h-3.5 w-3.5 text-[rgb(var(--signal-ok))]" aria-hidden="true" />
          <span>
            <span className={cn(NUM, 'font-semibold')}>{quote.bonus_seats}</span> free seats
            included, same plan and duration
          </span>
        </span>
      )}
    </p>
  );
}

function NextOffer({ text, quantity, onChooseQuantity, busy }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#5a63df]/35 px-3 py-2">
      <span className="text-muted-foreground">{text}</span>
      <button
        type="button"
        disabled={busy}
        onClick={() => onChooseQuantity(quantity)}
        className="h-7 cursor-pointer rounded-md border border-[#5a63df]/40 px-2.5 text-[11px] font-semibold text-[#5a63df] transition-colors hover:bg-[#5a63df]/[0.06] disabled:opacity-50 dark:text-[#bfc3ff]"
      >
        Use <span className={NUM}>{quantity}</span> seats
      </button>
    </div>
  );
}

export function QuoteOfferNotes({ quote, onChooseQuantity, busy }) {
  const saved = savingsPercent(quote);
  const nextText = nextOfferText(quote);
  const hasSaving = saved > 0 || quote.bonus_seats > 0;
  if (!hasSaving && !nextText) return null;
  return (
    <div className="space-y-2 text-xs">
      {hasSaving && <SavingsLine quote={quote} saved={saved} />}
      {nextText && (
        <NextOffer
          text={nextText}
          quantity={quote.next_offer.quantity}
          onChooseQuantity={onChooseQuantity}
          busy={busy}
        />
      )}
    </div>
  );
}
