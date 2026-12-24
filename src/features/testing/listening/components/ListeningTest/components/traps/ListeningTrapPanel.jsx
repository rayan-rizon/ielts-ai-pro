import React, { useId } from 'react';
import { ChevronLeft, ChevronRight, Headphones, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, PANEL, Pill, TITLE } from '@/features/dashboard/components/primitives.jsx';
import { useListeningTraps } from '../../context/ListeningTrapContext';
import TrapCard from './TrapCard';
import { TRAP_STATUS } from './trapStatus';

const NAV_BUTTON =
  'inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-[#e4e2f0] px-2.5 py-1.5 text-xs font-bold text-slate-600 transition-colors hover:bg-[#f4f3fb] disabled:opacity-40 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5';

/** Desktop: the selected trap, explained above the audioscript. */
export default function ListeningTrapPanel({ audioPlayerRef, onEvidenceReplay, className }) {
  const review = useListeningTraps();
  const headingId = useId();
  if (!review?.selected) return null;
  if (review.isMobile) return null;

  const { selected: trap, selectedIndex, traps, step, close, playToken } = review;
  const next = traps[selectedIndex + 1];
  const status = TRAP_STATUS[trap.status];

  return (
    <section
      aria-labelledby={headingId}
      className={cn(PANEL, '@container flex shrink-0 flex-col overflow-hidden', className)}
    >
      <div className="flex items-start justify-between gap-2 border-b border-[#eceafa] px-3 py-2.5 dark:border-white/[0.07]">
        <span className="hidden h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#5a63df]/10 text-[#5a63df] @[19rem]:grid dark:text-[#adb3ff]">
          <Headphones size={14} aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <div className="min-w-0">
            <h3 id={headingId} className={cn(TITLE, 'leading-tight [overflow-wrap:break-word]')}>
              Trap · Question {trap.number}
            </h3>
            <p className={cn(MICRO, 'text-slate-400')}>
              {selectedIndex + 1} of {traps.length}
            </p>
          </div>
          <Pill tone={status.tone} className="shrink-0 @[19rem]:ml-auto">
            {status.label}
          </Pill>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Close trap"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 transition-colors hover:bg-[#f4f3fb] hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-slate-200"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[46vh] overflow-y-auto p-3 custom-scrollbar">
        <TrapCard
          key={trap.number}
          trap={trap}
          playToken={playToken}
          audioPlayerRef={audioPlayerRef}
          onEvidenceReplay={onEvidenceReplay}
        />
      </div>

      <div className="flex items-center gap-2 border-t border-[#eceafa] p-2.5 dark:border-white/[0.07]">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={selectedIndex === 0}
          aria-label="Previous trap"
          className={cn(NAV_BUTTON, 'shrink-0 px-2.5')}
        >
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          disabled={!next}
          className={cn(NAV_BUTTON, 'min-w-0 flex-1 whitespace-nowrap')}
        >
          <span className="truncate">
            {next ? (
              <>
                Next <span className="hidden @[17rem]:inline">trap </span>· Q{next.number}
              </>
            ) : (
              'Last trap'
            )}
          </span>
          {next && <ChevronRight size={14} className="shrink-0" aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}
