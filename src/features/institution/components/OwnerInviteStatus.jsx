import React from 'react';
import { MailWarning } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, NUM } from '@/features/dashboard/components/primitives';
import { ownerInviteSummary, ownerPending } from '../services/ownerInvites';

export function OwnerInviteNote({ institution }) {
  if (!ownerPending(institution)) return null;
  return (
    <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-[rgb(var(--signal-warn))]">
      <MailWarning className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{ownerInviteSummary(institution)}</span>
    </p>
  );
}

export function PendingOwnersBanner({ institutions, onSelect }) {
  const pending = institutions.filter(ownerPending);
  if (!pending.length) return null;
  return (
    <section
      aria-label="Institutions waiting for their owner"
      className="rounded-xl border border-[rgba(var(--signal-warn),0.35)] bg-[rgba(var(--signal-warn),0.06)] p-3.5"
    >
      <p className={cn(MICRO, 'font-bold text-[rgb(var(--signal-warn))]')}>
        Waiting for owner · <span className={NUM}>{pending.length}</span>
      </p>
      <ul className="mt-2 space-y-1.5 text-xs">
        {pending.map((institution) => (
          <li key={institution.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 text-foreground">
              <span className="font-semibold">{institution.name}</span>{' '}
              <span className="text-muted-foreground">{ownerInviteSummary(institution)}</span>
            </span>
            <button
              type="button"
              onClick={() => onSelect(institution.id)}
              className="h-7 shrink-0 cursor-pointer rounded-md border border-[#e4e2f0] bg-white px-2.5 text-[11px] font-semibold text-[#5a63df] hover:border-[#5a63df]/40 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#bfc3ff]"
            >
              Open to resend
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
