import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Loader2, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { MUTED, NUM, WELL } from '@/features/dashboard/components/primitives';
import { BKASH_ACCOUNT } from '@/features/subscription/services/bkashAccount';
import { money } from '../institutionUtils';
import { useBkashOrder } from '../../services/useBkashOrder';

const BKASH_PINK = '#e2136e';
const FIELD =
  'h-10 w-full rounded-lg border border-[#e4e2f0] bg-white px-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus:border-[#e2136e]/60 focus:ring-4 focus:ring-[#e2136e]/10 dark:border-white/10 dark:bg-white/[0.03]';

function CopyValue({ label, value, display, large }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className={cn(MUTED, 'text-[11px] font-semibold')}>{label}</p>
        <p
          className={cn(
            NUM,
            'font-bold text-foreground',
            large ? 'text-[26px] leading-tight' : 'text-[15px]'
          )}
        >
          {display || value}
        </p>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label.toLowerCase()}`}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#e4e2f0] px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-[#e2136e]/40 hover:text-[#e2136e] dark:border-white/10"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

const STEPS = [
  'Open bKash and choose Send Money.',
  'Send the exact amount to the number above.',
  'Enter your bKash number and the TrxID from the confirmation message.',
];

function PayForm({ order, state, error, onSubmit }) {
  const [form, setForm] = useState({ sender: '', reference: '' });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const amount = (order.amount_minor / 100).toFixed(0);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(form);
      }}
    >
      <div className={cn(WELL, 'divide-y divide-[#e4e2f0] rounded-xl dark:divide-white/[0.07]')}>
        <CopyValue
          label="Send exactly"
          value={amount}
          display={money(order.amount_minor, order.currency)}
          large
        />
        <CopyValue
          label={`To this bKash number (${BKASH_ACCOUNT.type})`}
          value={BKASH_ACCOUNT.number}
        />
      </div>
      <ol className="space-y-1.5 text-[13px] text-foreground/85">
        {STEPS.map((step, index) => (
          <li key={step} className="flex gap-2.5">
            <span
              className={cn(
                NUM,
                'grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white'
              )}
              style={{ background: BKASH_PINK }}
            >
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-xs font-semibold text-foreground">Your bKash number</span>
          <input
            className={cn(FIELD, NUM)}
            inputMode="numeric"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            value={form.sender}
            onChange={set('sender')}
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-semibold text-foreground">Transaction ID (TrxID)</span>
          <input
            className={cn(FIELD, NUM, 'uppercase placeholder:normal-case')}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. BGH7K2LM9Q"
            value={form.reference}
            onChange={set('reference')}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-[rgb(var(--signal-fault))]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={state === 'sending'}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold text-white transition-[filter,transform] duration-150 hover:brightness-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#e2136e]/25 active:scale-[0.98] disabled:opacity-60"
        style={{ background: BKASH_PINK }}
      >
        {state === 'sending' && <Loader2 className="h-4 w-4 animate-spin" />}
        {state === 'sending' ? 'Submitting…' : 'Submit payment'}
      </button>
      <p className={cn(MUTED, 'text-[11px] leading-relaxed')}>
        We check every payment against our bKash statement before the seats are added.
      </p>
    </form>
  );
}

function Sent({ onClose }) {
  return (
    <div className="py-4 text-center">
      <CheckCircle2 className="mx-auto h-10 w-10 text-[rgb(var(--signal-ok))]" />
      <p className="mt-3 text-base font-extrabold text-foreground">Payment sent for checking</p>
      <p className={cn(MUTED, 'mx-auto mt-1.5 max-w-xs text-[13px] leading-relaxed')}>
        We usually confirm within a few hours. Your seats appear in Billing as soon as it is
        confirmed.
      </p>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 h-10 rounded-lg border border-[#e4e2f0] px-5 text-sm font-semibold text-foreground hover:bg-[#f7f6fd] dark:border-white/10 dark:hover:bg-white/5"
      >
        Done
      </button>
    </div>
  );
}

function Body({ pay, onClose }) {
  if (pay.state === 'sent') return <Sent onClose={onClose} />;
  if (pay.state === 'error')
    return (
      <div className="space-y-3 py-6 text-center text-[13px]">
        <p className="text-[rgb(var(--signal-fault))]">{pay.error}</p>
        <button
          type="button"
          onClick={pay.retry}
          className="inline-flex items-center gap-1.5 font-semibold text-[#e2136e]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </button>
      </div>
    );
  if (!pay.order)
    return (
      <div className="space-y-3" aria-busy="true">
        <div className={cn(WELL, 'h-[132px] animate-pulse rounded-xl')} />
        <div className={cn(WELL, 'h-20 animate-pulse rounded-xl')} />
      </div>
    );
  return <PayForm order={pay.order} state={pay.state} error={pay.error} onSubmit={pay.submit} />;
}

// Taka orders: the owner pays by bKash Send Money and submits the TrxID for an admin to check.
export function BkashPay({ open, onClose, request, onSubmitted }) {
  const pay = useBkashOrder({ open, request, onSubmitted });
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md gap-0 p-0">
        <div className="flex items-center gap-3 border-b border-[#e4e2f0] px-5 py-4 dark:border-white/[0.07]">
          <img src={BKASH_ACCOUNT.logo} alt="" className="h-9 w-9 rounded-lg object-contain" />
          <div>
            <DialogTitle className="text-base font-extrabold">Pay with bKash</DialogTitle>
            <DialogDescription className="text-xs">
              One payment for this order. Nothing renews.
            </DialogDescription>
          </div>
        </div>
        <div className="p-5">
          <Body pay={pay} onClose={onClose} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default BkashPay;
