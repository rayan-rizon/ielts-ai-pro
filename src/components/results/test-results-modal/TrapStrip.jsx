import React from 'react';
import { ArrowRight, Headphones } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  summarizeTraps,
  trapHeadline,
} from '@/features/testing/listening/components/ListeningTest/utils/listeningTraps';
import { NUM, pillTone } from '@/features/dashboard/components/primitives.jsx';

const TONE = { fell: 'fault', avoided: 'ok', skipped: 'warn' };

function detail({ avoided, skipped, fell }) {
  const parts = [];
  const notAvoided = fell + skipped;
  if (avoided && notAvoided) parts.push(`${avoided} avoided`);
  if (skipped) parts.push(`${skipped} skipped`);
  return parts.join(' · ');
}

/**
 * Listening only: how the verified traps in this test went, with one button
 * that opens the first trap the learner fell for.
 */
export default function TrapStrip({ traps, onReview }) {
  if (!traps?.length || !onReview) return null;
  const counts = summarizeTraps(traps);
  const sub = detail(counts);

  return (
    <div className="rc-up flex flex-wrap items-center gap-3 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 dark:border-amber-400/25 dark:bg-amber-500/[0.07]">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-400/25 text-amber-800 dark:text-amber-300">
        <Headphones size={16} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
          {trapHeadline(counts)}
        </p>
        {sub && <p className="text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      <span className="flex flex-wrap gap-1.5">
        {traps.map((trap) => (
          <span
            key={trap.number}
            className={cn(
              NUM,
              'rounded-md border px-2 py-0.5 text-[11px] font-bold',
              pillTone(TONE[trap.status])
            )}
          >
            Q{trap.number}
          </span>
        ))}
      </span>
      <button
        type="button"
        onClick={onReview}
        aria-label="Review traps"
        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#5a63df] px-3.5 py-2 text-xs font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4953c6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]"
      >
        Review traps
        <ArrowRight size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
