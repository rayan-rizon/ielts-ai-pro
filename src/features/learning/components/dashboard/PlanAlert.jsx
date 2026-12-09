import React from 'react';
import { AlertTriangle, Clock3, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED } from '@/features/dashboard/components/primitives';

const TONES = {
  warn: {
    shell:
      'border-[rgb(var(--signal-warn)/0.35)] bg-[rgb(var(--signal-warn)/0.08)] dark:bg-[rgb(var(--signal-warn)/0.1)]',
    chip: 'text-[rgb(var(--signal-warn))]',
  },
  info: {
    shell: 'border-[#5a63df]/25 bg-[#5a63df]/[0.05] dark:border-[#5a63df]/30 dark:bg-[#5a63df]/10',
    chip: 'text-[#5a63df]',
  },
  fault: {
    shell:
      'border-[rgb(var(--signal-fault)/0.35)] bg-[rgb(var(--signal-fault)/0.07)] dark:bg-[rgb(var(--signal-fault)/0.1)]',
    chip: 'text-[rgb(var(--signal-fault))]',
  },
};

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * One line. The session panel already holds Start; only a study-time suggestion
 * carries its own action, because acting on it means changing the saved time.
 */
const describeAttention = ({ kind, detail, missedDays }) => {
  if (detail) return detail;
  return kind === 'inactive'
    ? 'Your next session puts you back on pace; nothing to catch up.'
    : `${plural(missedDays, 'planned day')} missed this week. Your next session puts you back on pace.`;
};

const ICONS = {
  inactive: Clock3,
  recovery: RotateCcw,
  study_time: SlidersHorizontal,
};

/**
 * The page's only interruption. It appears when real practice history shows the
 * learner has drifted from the plan, and is silent otherwise.
 */
export default function PlanAlert({ attention, missedDays, onDismiss, onAction }) {
  if (!attention) return null;
  const tone = TONES[attention.tone] || TONES.warn;
  const Icon = ICONS[attention.kind] || AlertTriangle;

  return (
    <section
      role={attention.tone === 'fault' ? 'alert' : 'status'}
      className={cn('flex items-center gap-2.5 rounded-lg border py-1.5 pl-3 pr-1.5', tone.shell)}
    >
      <Icon
        className={cn('h-3.5 w-3.5 shrink-0', tone.chip)}
        strokeWidth={2.25}
        aria-hidden="true"
      />
      <p className={cn('min-w-0 flex-1 text-[13px] leading-snug', MUTED)}>
        <b className="font-bold text-slate-900 dark:text-white">{attention.title}.</b>{' '}
        {describeAttention({ kind: attention.kind, detail: attention.detail, missedDays })}
      </p>
      {attention.action === 'customize' && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex h-7 shrink-0 items-center rounded-md px-2.5 text-[11px] font-bold text-[#4a52c9] transition-colors hover:bg-[#5a63df]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/50 dark:text-[#afb5ff]"
        >
          Change study time
        </button>
      ) : null}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-black/5 dark:text-slate-400 dark:hover:bg-white/10"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </section>
  );
}
