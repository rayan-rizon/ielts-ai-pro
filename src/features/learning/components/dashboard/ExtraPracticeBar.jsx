import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM } from '@/features/dashboard/components/primitives';
import { formatMinutes } from './dashboardUtils';
import { getExtraPracticeTask } from './planFlexibility';

/**
 * Today's plan is done (or today has none) and a session waits later in the
 * plan: offer to bring it to today. Study time is a guide, so spare time should
 * turn into practice, not a wait for tomorrow.
 */
export default function ExtraPracticeBar({ days, todayKey, onReschedule, onSelect }) {
  const [moving, setMoving] = useState(false);
  const task = getExtraPracticeTask({ days, todayKey });
  if (!task) return null;
  const minutes = Number(task.estimated_time || task.estimated_minutes || 0);

  const handleClick = async () => {
    setMoving(true);
    try {
      await onReschedule(task, todayKey);
      onSelect?.(task);
    } finally {
      setMoving(false);
    }
  };

  return (
    <section
      aria-label="Practise more today"
      className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[#5a63df]/25 bg-[#5a63df]/[0.05] py-1.5 pl-3 pr-1.5 dark:border-[#5a63df]/30 dark:bg-[#5a63df]/10"
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#5a63df]" strokeWidth={2.25} aria-hidden />
      <p className={cn('min-w-0 flex-1 text-[13px] leading-snug', MUTED)}>
        <b className="font-bold text-slate-900 dark:text-white">Have more time today?</b> Next up:{' '}
        {task.title}
        {minutes ? (
          <>
            {' '}
            · <span className={NUM}>{formatMinutes(minutes)}</span>
          </>
        ) : null}
      </p>
      <button
        type="button"
        onClick={handleClick}
        disabled={moving}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-[#5a63df] px-2.5 text-[11px] font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#4a52c9] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/50 disabled:opacity-60"
      >
        Do it today
        <ArrowRight className="h-3 w-3" aria-hidden />
      </button>
    </section>
  );
}
