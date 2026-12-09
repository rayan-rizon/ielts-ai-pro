import React from 'react';
import { Check, RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { Bar, MICRO, MUTED, NUM, PANEL, Pill } from '@/features/dashboard/components/primitives';
import { date } from '../institutionUtils';
import { allocationUsage, endingSoon, seatTotals, setupSteps } from '../../services/setupProgress';
import { renewableSeats } from '../../services/renewal';

const ACTION_LABELS = {
  grant: 'Grant free seats',
  subscription: 'Buy seats',
  students: 'Invite students',
};

function StepMarker({ step, index }) {
  if (step.done) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--signal-ok))] text-white">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        NUM,
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold',
        step.current
          ? 'border-[#5a63df] bg-[#5a63df] text-white'
          : 'border-[#e4e2f0] text-slate-400 dark:border-white/15'
      )}
    >
      {index + 1}
    </span>
  );
}

function SetupProgress({ steps, onAction }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <section aria-label="Setup progress" className={cn(PANEL, 'p-4 sm:p-5')}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-extrabold text-foreground">
          {done === steps.length ? 'Students are practising' : 'Getting students practising'}
        </h2>
        <span className={cn(NUM, MUTED, 'text-[11px]')}>
          {done}/{steps.length} done
        </span>
      </div>
      <ol className="grid gap-4 md:grid-cols-4 md:gap-3">
        {steps.map((step, index) => (
          <li key={step.key} className="flex gap-2.5 md:flex-col md:gap-2">
            <div className="flex items-center gap-2 md:w-full">
              <StepMarker step={step} index={index} />
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'hidden h-px flex-1 md:block',
                    step.done ? 'bg-[rgb(var(--signal-ok)/0.5)]' : 'bg-[#e4e2f0] dark:bg-white/10'
                  )}
                />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <p
                className={cn(
                  'text-xs font-bold',
                  step.done || step.current ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                {step.label}
              </p>
              <p className={cn(MUTED, 'text-[11px] leading-snug break-words')}>{step.detail}</p>
              {step.current && step.action && (
                <Button
                  size="sm"
                  className="mt-1 h-7 bg-[#5a63df] px-2.5 text-[11px] font-bold text-white hover:bg-[#4d55c7]"
                  onClick={() => onAction(step.action)}
                >
                  {ACTION_LABELS[step.action]}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LedgerCell({ label, value, hint, tone }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <p className={cn(MICRO, MUTED)}>{label}</p>
      <p
        className={cn(
          NUM,
          'mt-1 text-xl font-bold',
          tone === 'warn' && value > 0 ? 'text-[rgb(var(--signal-warn))]' : 'text-foreground'
        )}
      >
        {value}
      </p>
      <p className={cn(MUTED, 'text-[10px]')}>{hint}</p>
    </div>
  );
}

function SeatLedger({ counts, totals, ending }) {
  const breakdown = [
    totals.paid && `${totals.paid} paid`,
    totals.bonus && `${totals.bonus} bonus`,
    totals.free && `${totals.free} free`,
  ].filter(Boolean);
  return (
    <section aria-label="Seat ledger" className={cn(PANEL, 'overflow-hidden')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e4e2f0] px-4 py-3 dark:border-white/[0.07]">
        <h2 className="text-sm font-extrabold text-foreground">
          <span className={NUM}>{totals.total}</span> seats
        </h2>
        <span className={cn(MUTED, 'text-[11px]')}>
          {breakdown.length ? breakdown.join(', ') : 'No seats yet'}
        </span>
      </div>
      <div className="grid grid-cols-2 divide-x divide-y divide-[#e4e2f0] sm:grid-cols-5 sm:divide-y-0 dark:divide-white/[0.07]">
        <LedgerCell label="To hand out" value={counts.available} hint="Free to invite" />
        <LedgerCell label="Invited" value={counts.invited} hint="Not accepted yet" />
        <LedgerCell label="Waiting" value={counts.waiting} hint="Own plan ends first" />
        <LedgerCell label="Active" value={counts.active} hint="Using access now" />
        <LedgerCell label="Ending soon" value={ending.length} hint="Within 14 days" tone="warn" />
      </div>
    </section>
  );
}

function allocationName(order) {
  const plan = order.tier === 'premium' ? 'Premium' : 'Pro';
  const length = order.months ? `${order.months} month` : `${order.access_days} days`;
  return `${plan} · ${length}`;
}

function Allocations({ usage }) {
  if (!usage.length) return null;
  return (
    <section aria-label="Allocations" className={cn(PANEL, 'p-4')}>
      <h2 className="mb-3 text-sm font-extrabold text-foreground">Allocations</h2>
      <ul className="space-y-3">
        {usage.map(({ order, total, free }) => (
          <li
            key={order.id}
            className="grid gap-1.5 sm:grid-cols-[1fr_12rem] sm:items-center sm:gap-4"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-foreground">{allocationName(order)}</span>
              <Pill tone={order.source === 'paid' ? 'accent' : 'ok'} className="text-[10px]">
                {order.source === 'paid' ? 'Purchased' : 'Free'}
              </Pill>
              <span className={cn(MUTED, 'text-[11px]')}>
                Hand out by {date(order.activation_deadline)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Bar value={total ? ((total - free) / total) * 100 : 0} className="flex-1" />
              <span className={cn(NUM, MUTED, 'w-16 text-right text-[11px]')}>
                {total - free}/{total} used
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EndingSoon({ seats, renewable, onRenew }) {
  if (!seats.length) return null;
  return (
    <section aria-label="Access ending soon" className={cn(PANEL, 'p-4')}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-foreground">Access ending in 14 days</h2>
        {renewable > 0 && onRenew && (
          <Button
            size="sm"
            onClick={onRenew}
            className="h-7 gap-1.5 bg-[#5a63df] px-2.5 text-xs font-bold text-white hover:bg-[#4d55c7]"
          >
            <RefreshCcw className="h-3.5 w-3.5" />
            Renew {renewable} {renewable === 1 ? 'student' : 'students'}
          </Button>
        )}
      </div>
      <ul className="divide-y divide-[#e4e2f0] text-xs dark:divide-white/[0.07]">
        {seats.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate font-semibold text-foreground">
              {s.recipient_name || s.recipient_email}
            </span>
            <span className={cn(NUM, 'shrink-0 text-[rgb(var(--signal-warn))]')}>
              {date(s.access_until)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OverviewTab({ institution, seats, orders = [], counts, admin = false, onAction }) {
  const steps = setupSteps({ institution, seats, orders, counts, admin });
  const ending = endingSoon(seats);
  return (
    <div className="space-y-3">
      <SetupProgress steps={steps} onAction={onAction} />
      <SeatLedger counts={counts} totals={seatTotals(seats, orders)} ending={ending} />
      <Allocations usage={allocationUsage(seats, orders)} />
      <EndingSoon
        seats={ending}
        renewable={renewableSeats(seats).length}
        onRenew={onAction ? () => onAction('renew') : undefined}
      />
    </div>
  );
}

export default OverviewTab;
