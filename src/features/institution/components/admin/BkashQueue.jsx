import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AdminButton, MICRO, MUTED, NUM, PANEL } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';
import { institutionRequest } from '../../services/institutions';
import { money } from '../institutionUtils';

const when = (value) =>
  new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

function RejectForm({ onCancel, onReject, busy }) {
  const [note, setNote] = useState('');
  return (
    <form
      className="flex w-full flex-col gap-1.5 sm:w-auto sm:flex-row sm:items-center"
      onSubmit={(e) => {
        e.preventDefault();
        onReject(note);
      }}
    >
      <input
        autoFocus
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Why it was not found"
        aria-label="Reason for rejecting"
        className="h-7 rounded-md border border-stone-200 bg-white px-2 text-xs outline-none focus:border-[#5a63df]/50 dark:border-white/10 dark:bg-white/[0.03] sm:w-52"
      />
      <div className="flex gap-1.5">
        <AdminButton size="sm" variant="destructive" type="submit" disabled={busy || !note.trim()}>
          Reject
        </AdminButton>
        <AdminButton size="sm" variant="ghost" type="button" onClick={onCancel}>
          Cancel
        </AdminButton>
      </div>
    </form>
  );
}

function PaymentRow({ payment, busy, onConfirm, onReject }) {
  const [rejecting, setRejecting] = useState(false);
  const seats = payment.quantity + (payment.bonus_quantity || 0);
  return (
    <li className="flex flex-col gap-2 px-3.5 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-stone-800 dark:text-stone-100">
          {payment.institution_name}
          <span className={cn(NUM, 'ml-2 font-bold text-[#e2136e]')}>
            {money(payment.amount_minor, payment.currency)}
          </span>
        </p>
        <p className={cn(MUTED, 'text-[11px]')}>
          TrxID{' '}
          <span className={cn(NUM, 'font-semibold text-stone-700 dark:text-stone-200')}>
            {payment.reference}
          </span>{' '}
          from <span className={NUM}>{payment.sender}</span> · {seats}{' '}
          {payment.tier === 'premium' ? 'Premium' : 'Pro'} seats, {payment.months} mo ·{' '}
          {when(payment.submitted_at)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {rejecting ? (
          <RejectForm
            busy={busy}
            onCancel={() => setRejecting(false)}
            onReject={(note) => onReject(payment, note)}
          />
        ) : (
          <>
            <AdminButton
              size="sm"
              variant="outline"
              onClick={() => setRejecting(true)}
              disabled={busy}
            >
              Not found
            </AdminButton>
            <AdminButton
              size="sm"
              variant="accent"
              onClick={() => onConfirm(payment)}
              disabled={busy}
            >
              Confirm payment
            </AdminButton>
          </>
        )}
      </div>
    </li>
  );
}

// bKash payments from taka institutions, waiting for an admin to match them to the statement.
export function BkashQueue({ onChanged }) {
  const [payments, setPayments] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setPayments((await institutionRequest('bkash_queue')) || []);
    } catch {
      setPayments([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (payment, action, note) => {
    setBusyId(payment.order_id);
    try {
      await institutionRequest(action, { order_id: payment.order_id, note });
      toast.success(
        action === 'bkash_confirm' ? 'Payment confirmed. Seats added.' : 'Payment rejected'
      );
      await load();
      onChanged?.();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!payments.length) return null;
  return (
    <section aria-label="bKash payments to check" className={cn(PANEL, 'overflow-hidden')}>
      <div className="border-b border-stone-200/80 px-3.5 py-2.5 dark:border-white/[0.07]">
        <p className={cn(MICRO, 'text-stone-700 dark:text-stone-200')}>
          bKash payments to check · <span className={NUM}>{payments.length}</span>
        </p>
      </div>
      <ul className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
        {payments.map((payment) => (
          <PaymentRow
            key={payment.order_id}
            payment={payment}
            busy={busyId === payment.order_id}
            onConfirm={(p) => review(p, 'bkash_confirm')}
            onReject={(p, note) => review(p, 'bkash_reject', note)}
          />
        ))}
      </ul>
    </section>
  );
}

export default BkashQueue;
