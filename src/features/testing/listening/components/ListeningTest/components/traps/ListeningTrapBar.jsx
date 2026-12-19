import React from 'react';
import { Headphones } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM, pillTone } from '@/features/dashboard/components/primitives.jsx';
import { useListeningTraps } from '../../context/ListeningTrapContext';
import { summarizeTraps, trapHeadline } from '../../utils/listeningTraps';
import { TRAP_STATUS } from './trapStatus';

/** Above the questions: every trap in the test, one tap to open each. */
export default function ListeningTrapBar({ className }) {
  const review = useListeningTraps();
  if (!review) return null;
  const { traps, selected, selectTrap } = review;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-300/70 bg-amber-50/80 px-3 py-2 dark:border-amber-400/20 dark:bg-amber-500/[0.06]',
        className
      )}
    >
      <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
        <Headphones
          size={14}
          className="shrink-0 text-amber-700 dark:text-amber-300"
          aria-hidden="true"
        />
        {trapHeadline(summarizeTraps(traps))}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {traps.map((trap) => {
          const isSelected = selected?.number === trap.number;
          return (
            <button
              key={trap.number}
              type="button"
              onClick={() => selectTrap(trap.number)}
              aria-label={`Trap for question ${trap.number}`}
              aria-pressed={isSelected}
              title={TRAP_STATUS[trap.status].label}
              className={cn(
                NUM,
                'rounded-md border px-2 py-0.5 text-[11px] font-bold transition-colors',
                isSelected
                  ? 'border-[#5a63df] bg-[#5a63df] text-white'
                  : pillTone(TRAP_STATUS[trap.status].tone)
              )}
            >
              Q{trap.number}
            </button>
          );
        })}
      </span>
    </div>
  );
}
