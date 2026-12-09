import React from 'react';
import { Inbox, MailWarning } from 'lucide-react';
import { AdminButton, MICRO, MUTED, NUM, PANEL } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';
import { ownerInviteSummary, ownerPending } from '../../services/ownerInvites';

function QueueRow({ icon: Icon, tone, title, detail, children }) {
  return (
    <li className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon
          aria-hidden="true"
          className={cn(
            'mt-0.5 h-3.5 w-3.5 shrink-0',
            tone === 'warn' ? 'text-[rgb(var(--signal-warn))]' : 'text-[#5a63df]'
          )}
        />
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-stone-800 dark:text-stone-100">{title}</p>
          <p className={cn(MUTED, 'text-[11px]')}>{detail}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 pl-6 sm:pl-0">{children}</div>
    </li>
  );
}

// What an admin should do next, in order: review requests, then chase owners who never joined.
export function AttentionQueue({
  institutions,
  pendingCount,
  resendingId,
  onReviewRequests,
  onOpen,
  onResend,
}) {
  const owners = institutions.filter(ownerPending);
  const requests = Number(pendingCount) || 0;
  const total = owners.length + requests;
  if (!total) return null;
  return (
    <section aria-label="Needs attention" className={cn(PANEL, 'overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-stone-200/80 px-3.5 py-2.5 dark:border-white/[0.07]">
        <p className={cn(MICRO, 'text-stone-700 dark:text-stone-200')}>
          Needs attention · <span className={NUM}>{total}</span>
        </p>
      </div>
      <ul className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
        {requests > 0 && (
          <QueueRow
            icon={Inbox}
            tone="accent"
            title={`${requests} institution ${requests === 1 ? 'request' : 'requests'} to review`}
            detail="Approving creates the institution, sends a 30-day owner invitation and grants pilot seats."
          >
            <AdminButton variant="accent" size="sm" onClick={onReviewRequests}>
              Review
            </AdminButton>
          </QueueRow>
        )}
        {owners.map((institution) => (
          <QueueRow
            key={institution.id}
            icon={MailWarning}
            tone="warn"
            title={`${institution.name}: owner has not joined`}
            detail={`${institution.owner_email} · ${ownerInviteSummary(institution)}`}
          >
            <AdminButton
              variant="outline"
              size="sm"
              loading={resendingId === institution.id}
              disabled={Boolean(resendingId)}
              onClick={() => onResend(institution)}
            >
              Resend invite
            </AdminButton>
            <AdminButton variant="ghost" size="sm" onClick={() => onOpen(institution.id)}>
              Open
            </AdminButton>
          </QueueRow>
        ))}
      </ul>
    </section>
  );
}

export default AttentionQueue;
