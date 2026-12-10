import React, { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Check, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM } from '@/features/dashboard/components/primitives';
import { SlidingPill } from '../motion/PanelMotion';
import { EASE_OUT } from '../motion/motionTokens';
import { bonusFor, MAX_SEATS } from '../../services/seatMath';

const PLANS = [
  { value: 'pro', name: 'Pro', detail: 'More AI help and a study plan that fits each student.' },
  {
    value: 'premium',
    name: 'Premium',
    detail: 'The most AI practice and support for every part of IELTS.',
  },
];
const LENGTHS = [
  { value: 1, label: '1 month' },
  { value: 3, label: '3 months' },
];
const PRESETS = [10, 25, 50, 100];

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]';

export function StepLabel({ index, children, id }) {
  return (
    <h3 id={id} className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-foreground">
      <span
        aria-hidden="true"
        className={cn(
          NUM,
          'flex h-5 w-5 items-center justify-center rounded-full bg-[#5a63df]/10 text-[11px] font-bold text-[#4d56cf] dark:bg-[#8f97ff]/15 dark:text-[#c3c7ff]'
        )}
      >
        {index}
      </span>
      {children}
    </h3>
  );
}

function RadioMark({ on }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-4 w-4 items-center justify-center rounded-full border transition-colors duration-200',
        on ? 'border-[#5a63df] bg-[#5a63df] text-white' : 'border-slate-300 dark:border-white/20'
      )}
    >
      <AnimatePresence initial={false}>
        {on && (
          <m.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            <Check className="h-2.5 w-2.5" strokeWidth={3} />
          </m.span>
        )}
      </AnimatePresence>
    </span>
  );
}

export function PlanChoice({ value, disabled, onChange }) {
  return (
    <div role="radiogroup" aria-labelledby="buy-plan" className="grid gap-2.5 sm:grid-cols-2">
      {PLANS.map((plan) => {
        const on = plan.value === value;
        return (
          <button
            key={plan.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(plan.value)}
            className={cn(
              'relative isolate cursor-pointer rounded-xl border border-[#e4e2f0] bg-white p-3.5 text-left transition-[border-color,transform] duration-200 hover:border-[#5a63df]/40 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.03]',
              FOCUS
            )}
          >
            {on && (
              <SlidingPill
                group="buy-plan"
                className="-m-px rounded-xl border-2 border-[#5a63df] bg-[#5a63df]/[0.04] dark:border-[#8f97ff] dark:bg-[#8f97ff]/[0.07]"
              />
            )}
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-foreground">{plan.name}</span>
              <RadioMark on={on} />
            </span>
            <span className={cn(MUTED, 'mt-1 block text-xs leading-relaxed')}>{plan.detail}</span>
          </button>
        );
      })}
    </div>
  );
}

export function LengthChoice({ value, disabled, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-labelledby="buy-length"
      className="inline-grid grid-cols-2 gap-1 rounded-xl border border-[#e4e2f0] bg-[#f4f3fb] p-1 dark:border-white/10 dark:bg-white/[0.03]"
    >
      {LENGTHS.map((length) => {
        const on = length.value === value;
        return (
          <button
            key={length.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(length.value)}
            className={cn(
              'relative isolate h-8 min-w-24 rounded-lg px-3 text-[13px] font-semibold transition-colors duration-200',
              FOCUS,
              on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {on && (
              <SlidingPill
                group="buy-length"
                className="rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:bg-white/10"
              />
            )}
            {length.label}
          </button>
        );
      })}
    </div>
  );
}

const STEP_BUTTON = cn(
  'flex h-10 w-10 items-center justify-center text-slate-600 transition-colors hover:bg-[#f4f3fb] hover:text-foreground active:bg-[#ebeaf7] disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/5',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5a63df]'
);

// Lets the owner clear the field and type a new number; the order only changes on a valid one.
function useSeatDraft(value, onChange) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const type = (text) => {
    setDraft(text);
    if (Number(text) >= 1) onChange(text);
  };
  return { draft, type, settle: () => setDraft(String(value)) };
}

function Stepper({ value, disabled, onChange }) {
  const { draft, type, settle } = useSeatDraft(value, onChange);
  return (
    <div className="inline-flex items-stretch overflow-hidden rounded-xl border border-[#e4e2f0] bg-white dark:border-white/10 dark:bg-white/[0.03]">
      <button
        type="button"
        aria-label="One seat fewer"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
        className={STEP_BUTTON}
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-labelledby="buy-seats"
        min={1}
        max={MAX_SEATS}
        disabled={disabled}
        value={draft}
        onChange={(e) => type(e.target.value)}
        onBlur={settle}
        className={cn(
          NUM,
          'w-20 border-x border-[#e4e2f0] bg-transparent text-center text-base font-bold text-foreground outline-none transition-colors focus:bg-[#f7f7fb] dark:border-white/10 dark:focus:bg-white/5'
        )}
      />
      <button
        type="button"
        aria-label="One seat more"
        disabled={disabled || value >= MAX_SEATS}
        onClick={() => onChange(value + 1)}
        className={STEP_BUTTON}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

function Presets({ value, disabled, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {PRESETS.map((preset) => {
        const bonus = bonusFor(preset);
        const on = value === preset;
        return (
          <button
            key={preset}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onChange(preset)}
            className={cn(
              'relative isolate rounded-xl border border-[#e4e2f0] bg-white px-3 py-1.5 text-xs transition-[border-color,transform] duration-200 hover:border-[#5a63df]/40 active:scale-[0.97] disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.03]',
              FOCUS
            )}
          >
            {on && (
              <SlidingPill
                group="buy-preset"
                className="-m-px rounded-xl border-2 border-[#5a63df] dark:border-[#8f97ff]"
              />
            )}
            <span className={cn(NUM, 'font-bold text-foreground')}>{preset}</span>{' '}
            <span className="text-muted-foreground">seats</span>
            {bonus > 0 && (
              <span className="ml-1.5 font-semibold text-[rgb(var(--signal-ok))]">
                +{bonus} free
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const MAX_SQUARES = 110;

function squareScale(total) {
  return total <= MAX_SQUARES ? 1 : Math.ceil(total / MAX_SQUARES);
}

// One square per seat (or per few seats on big orders): what the owner is about to hand out.
function SeatPreview({ quantity }) {
  const bonus = bonusFor(quantity);
  const per = squareScale(quantity + bonus);
  const paidSquares = Math.ceil(quantity / per);
  const freeSquares = Math.ceil(bonus / per);
  const squares = Array.from({ length: paidSquares + freeSquares }, (_, i) => i >= paidSquares);
  return (
    <figure className="rounded-xl border border-[#ebeaf7] bg-[#fbfbfe] p-3.5 dark:border-white/[0.07] dark:bg-white/[0.02]">
      <div aria-hidden="true" className="flex flex-wrap gap-[5px]">
        <AnimatePresence initial={false}>
          {squares.map((free, i) => (
            <m.span
              key={`${i}-${free}`}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.4 }}
              transition={{ duration: 0.22, ease: EASE_OUT, delay: Math.min(i, 30) * 0.006 }}
              className={cn(
                'h-2.5 w-2.5 rounded-[3px]',
                free ? 'bg-[rgb(var(--signal-ok))]' : 'bg-[#5a63df] dark:bg-[#8f97ff]'
              )}
            />
          ))}
        </AnimatePresence>
      </div>
      <figcaption className={cn(MUTED, 'mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs')}>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[2px] bg-[#5a63df] dark:bg-[#8f97ff]" />
          <span className={cn(NUM, 'font-semibold text-foreground')}>{quantity}</span> paid
        </span>
        {bonus > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[rgb(var(--signal-ok))]" />
            <span className={cn(NUM, 'font-semibold text-foreground')}>{bonus}</span> free
          </span>
        )}
        <span className="ml-auto">
          {per === 1 ? 'Each square is a seat' : `Each square is ${per} seats`}
        </span>
      </figcaption>
    </figure>
  );
}

export function SeatCount({ value, disabled, onChange }) {
  return (
    <div className="space-y-3">
      <Stepper value={value} disabled={disabled} onChange={onChange} />
      <Presets value={value} disabled={disabled} onChange={onChange} />
      <SeatPreview quantity={value} />
      <p className={cn(MUTED, 'text-xs')}>
        Seat rate drops from 10 seats. Orders of 50 or more include free seats.
      </p>
    </div>
  );
}
