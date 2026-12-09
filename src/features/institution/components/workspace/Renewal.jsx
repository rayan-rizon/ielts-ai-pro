import React, { useEffect, useRef, useState } from 'react';
import { RefreshCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { PANEL } from '@/features/dashboard/components/primitives';
import { pendingRenewals, studentLabel } from '../../services/renewal';

const NAMES_SHOWN = 4;

function names(seats) {
  const shown = seats.slice(0, NAMES_SHOWN).map(studentLabel).join(', ');
  const more = seats.length - NAMES_SHOWN;
  return more > 0 ? `${shown} and ${more} more` : shown;
}

// Above checkout while renewing: who the purchase is for and how the hand-over works.
export function RenewingStudents({ seats, onClear }) {
  if (!seats.length) return null;
  return (
    <section
      aria-label="Renewing students"
      className={cn(PANEL, 'flex items-start gap-3 border-[#5a63df]/30 p-4 text-xs')}
    >
      <RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-[#5a63df]" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-bold text-foreground">
          Renewing {seats.length} {seats.length === 1 ? 'student' : 'students'}
        </p>
        <p className="text-muted-foreground">
          {names(seats)}. After payment they continue automatically on the day the current seat
          ends. No new invitation is needed.
        </p>
      </div>
      <button
        type="button"
        onClick={onClear}
        aria-label="Stop renewing these students"
        className="rounded p-1 text-muted-foreground hover:bg-[#5a63df]/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </section>
  );
}

// After payment the server assigns the new seats to the same students (no invitation). The
// workspace asks for it as soon as it sees the paid order; the scheduled job is the backstop.
export function RenewalProgress({ orders, onFinish }) {
  const ready = pendingRenewals(orders);
  const attempted = useRef(new Set());
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    for (const order of ready) {
      if (attempted.current.has(order.id)) continue;
      attempted.current.add(order.id);
      Promise.resolve(onFinish(order.id)).then((ok) => ok || setFailed(true));
    }
  }, [ready, onFinish]);
  if (!ready.length) return null;
  const count = ready.reduce((sum, order) => sum + order.renewal_seat_ids.length, 0);
  const noun = count === 1 ? 'student' : 'students';
  return (
    <section
      aria-label="Renewal in progress"
      className={cn(
        PANEL,
        'flex flex-col gap-3 border-[rgb(var(--signal-ok)/0.35)] p-4 sm:flex-row sm:items-center sm:justify-between'
      )}
    >
      <div className="space-y-0.5 text-xs">
        <p className="font-bold text-foreground">
          Payment received. Renewing {count} {noun}
        </p>
        <p className="text-muted-foreground">
          {failed
            ? 'This is taking longer than usual. It finishes on its own within a few minutes, or try now.'
            : 'No new invitation is needed. Each continues on the day the current seat ends.'}
        </p>
      </div>
      {failed && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => ready.forEach((order) => onFinish(order.id))}
          className="h-8 shrink-0 gap-1.5 px-3 text-xs font-bold"
        >
          <RefreshCcw className="h-3.5 w-3.5" />
          Try now
        </Button>
      )}
    </section>
  );
}
