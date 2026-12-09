import React, { useEffect, useState } from 'react';
import { Clock, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

// What a pause does, stated where the admin decides. Mirrors the database rules for
// institutions.status = 'suspended'.
export const PAUSE_EFFECT =
  'Stops new purchases, invitations, join links and owner emails. Students who already have access keep it until their seat ends.';

const QUIET =
  'h-8 gap-1.5 px-2.5 text-xs font-semibold text-muted-foreground hover:bg-[#5a63df]/[0.06] hover:text-[#5a63df] dark:hover:text-[#c3c7ff]';

// Two-step control: the first click asks, the second acts. Archived institutions have no control.
export function PauseInstitutionButton({ status, busy, onChange }) {
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setConfirming(false), [status]);
  if (status !== 'active' && status !== 'suspended') return null;
  const pausing = status === 'active';
  const Icon = pausing ? Pause : Play;

  if (confirming)
    return (
      <ConfirmStatus
        pausing={pausing}
        busy={busy}
        onConfirm={() => onChange(pausing ? 'suspended' : 'active')}
        onCancel={() => setConfirming(false)}
      />
    );
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(QUIET, pausing && 'hover:bg-amber-500/10 hover:text-amber-700')}
      disabled={busy}
      onClick={() => setConfirming(true)}
    >
      <Icon className="h-3.5 w-3.5" />
      {pausing ? 'Pause institution' : 'Resume institution'}
    </Button>
  );
}

function ConfirmStatus({ pausing, busy, onConfirm, onCancel }) {
  const Icon = pausing ? Pause : Play;
  return (
    <span
      role="group"
      aria-label={pausing ? 'Pause institution' : 'Resume institution'}
      className="inline-flex items-center gap-1 rounded-md border border-[#e4e2f0] bg-white px-1 py-0.5 dark:border-white/10 dark:bg-white/[0.03]"
    >
      <Button
        size="sm"
        disabled={busy}
        className={cn(
          'h-7 gap-1.5 px-2.5 text-xs font-bold text-white',
          pausing ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#5a63df] hover:bg-[#4d55c7]'
        )}
        onClick={onConfirm}
      >
        <Icon className="h-3.5 w-3.5" />
        {pausing ? 'Confirm pause' : 'Confirm resume'}
      </Button>
      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onCancel}>
        Cancel
      </Button>
    </span>
  );
}

// Shown on the workspace while an institution is paused, to admins and owners alike.
export function PausedNotice({ status, admin }) {
  if (status === 'active') return null;
  const archived = status === 'archived';
  return (
    <section
      role="status"
      aria-label={archived ? 'Institution archived' : 'Institution paused'}
      className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-4 py-3 text-xs text-amber-900 dark:text-amber-100"
    >
      <Pause className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="space-y-0.5">
        <p className="font-bold">
          {archived ? 'This institution is archived' : 'This institution is paused'}
        </p>
        <p>
          {archived
            ? 'Nothing new can happen here. Students who already have access keep it until their seat ends.'
            : admin
              ? `${PAUSE_EFFECT} Resume it from the header when ready.`
              : 'New purchases, invitations and join links are on hold. Your students who already have access keep it. Contact support to resume.'}
        </p>
      </div>
    </section>
  );
}

// Self-serve institutions while their free pilot seats are under review.
export function PilotReviewNotice({ review }) {
  if (review !== 'pending') return null;
  return (
    <section
      role="status"
      aria-label="Pilot seats under review"
      className="flex items-start gap-3 rounded-xl border border-[#5a63df]/25 bg-[#5a63df]/[0.05] px-4 py-3 text-xs text-slate-700 dark:text-slate-200"
    >
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#5a63df]" />
      <div className="space-y-0.5">
        <p className="font-bold">Free pilot seats are under review</p>
        <p>
          Usually within 24 hours. You can already buy seats, share a join link and invite students;
          we email you when the free seats are ready.
        </p>
      </div>
    </section>
  );
}
