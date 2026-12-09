import React from 'react';
import { RefreshCcw, UserPlus, X } from 'lucide-react';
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
          {names(seats)}. After payment you invite them with one click, and each continues on the
          day the current seat ends.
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

// After payment: one click invites the renewing students into the new seats.
export function RenewalInviteNotice({ orders, busy, onInvite }) {
  const ready = pendingRenewals(orders);
  if (!ready.length) return null;
  return (
    <>
      {ready.map((order) => {
        const count = order.renewal_seat_ids.length;
        const noun = count === 1 ? 'student' : 'students';
        return (
          <section
            key={order.id}
            aria-label="Renewal ready"
            className={cn(
              PANEL,
              'flex flex-col gap-3 border-[rgb(var(--signal-ok)/0.35)] p-4 sm:flex-row sm:items-center sm:justify-between'
            )}
          >
            <div className="space-y-0.5 text-xs">
              <p className="font-bold text-foreground">
                Payment received. Invite your {count} renewing {noun}
              </p>
              <p className="text-muted-foreground">
                They get an email to accept. Each continues on the day the current seat ends.
              </p>
            </div>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => onInvite(order.id)}
              className="h-8 shrink-0 gap-1.5 bg-[#5a63df] px-3 text-xs font-bold text-white hover:bg-[#4d55c7]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Invite {count} {noun}
            </Button>
          </section>
        );
      })}
    </>
  );
}
