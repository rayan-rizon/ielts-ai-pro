import React from 'react';
import { MailWarning } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Admin-only: nothing else on this page matters until the owner has accepted.
export function OwnerJoinNotice({ institution, busy, onResend }) {
  if (institution.owner_auth_id || institution.status !== 'active') return null;
  return (
    <section
      aria-label="Owner has not joined"
      className="flex flex-col gap-3 rounded-xl border border-[rgb(var(--signal-warn)/0.35)] bg-[rgb(var(--signal-warn)/0.06)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <MailWarning
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--signal-warn))]"
        />
        <div className="min-w-0 text-xs">
          <p className="font-bold text-foreground">
            {institution.owner_email} has not opened the workspace yet
          </p>
          <p className="mt-0.5 text-muted-foreground">
            Students cannot be invited until the owner accepts. A new invitation lasts 30 days.
          </p>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={onResend}
        className="h-8 shrink-0 text-xs font-semibold"
      >
        Resend owner invite
      </Button>
    </section>
  );
}
