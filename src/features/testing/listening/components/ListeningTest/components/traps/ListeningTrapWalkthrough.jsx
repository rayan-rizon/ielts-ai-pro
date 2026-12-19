import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Headphones, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, NUM, PANEL, Pill, TITLE } from '@/features/dashboard/components/primitives.jsx';
import { useListeningTraps } from '../../context/ListeningTrapContext';
import TrapCard from './TrapCard';
import { TRAP_STATUS } from './trapStatus';

const DOT = {
  fell: 'bg-[rgb(var(--signal-fault))]',
  avoided: 'bg-[rgb(var(--signal-ok))]',
  skipped: 'bg-[rgb(var(--signal-warn))]',
};

function useEscape(active, onEscape) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onEscape();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, onEscape]);
}

function TrapProgress({ traps, selectedIndex, selectTrap }) {
  return (
    <div className="mt-2 flex gap-[3px]">
      {traps.map((trap, index) => {
        const isCurrent = index === selectedIndex;
        return (
          <button
            key={trap.number}
            type="button"
            onClick={() => selectTrap(trap.number)}
            aria-label={`Go to trap ${index + 1}, question ${trap.number}`}
            aria-current={isCurrent ? 'step' : undefined}
            className="min-w-0 flex-1 py-2"
          >
            <span
              className={cn(
                'block h-1.5 rounded-full transition-colors duration-200',
                isCurrent ? 'bg-[#5a63df]' : cn('opacity-60', DOT[trap.status])
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

function WalkthroughHeader({ review, titleId }) {
  const { traps, selectedIndex, selectTrap, close } = review;
  return (
    <div>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={close}
          aria-label="Close listening traps"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#e4e2f0] bg-white text-slate-500 dark:border-white/10 dark:bg-white/5"
        >
          <X size={16} aria-hidden="true" />
        </button>
        <h2 id={titleId} className={cn(TITLE, 'whitespace-nowrap')}>
          Listening traps
        </h2>
        <p className={cn(NUM, 'ml-auto text-[11px] text-slate-500')}>
          {selectedIndex + 1} of {traps.length}
        </p>
      </div>
      <TrapProgress traps={traps} selectedIndex={selectedIndex} selectTrap={selectTrap} />
    </div>
  );
}

function WalkthroughSheet({ review }) {
  const titleId = useId();
  const { selected: trap, selectedIndex, traps, step, close, seeInTest, playToken } = review;
  const isLast = selectedIndex === traps.length - 1;
  const status = TRAP_STATUS[trap.status];
  useEscape(true, close);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[70] flex flex-col bg-[#f6f5fb] px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] dark:bg-[#0c0b10]"
    >
      <WalkthroughHeader review={review} titleId={titleId} />

      <div className={cn(PANEL, 'mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto p-4')}>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              NUM,
              'rounded-md bg-[#5a63df]/10 px-2 py-0.5 text-xs font-bold text-[#454cba] dark:text-[#adb3ff]'
            )}
          >
            Q{trap.number}
          </span>
          <span className="text-[11px] text-slate-500">Part {trap.partIndex + 1}</span>
          <Pill tone={status.tone} className="ml-auto">
            {status.label}
          </Pill>
        </div>
        {trap.prompt && (
          <p className="text-[13px] leading-snug text-slate-500 dark:text-slate-400">
            {trap.prompt}
          </p>
        )}
        <TrapCard key={trap.number} trap={trap} playToken={playToken} large />
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={selectedIndex === 0}
          className="flex h-11 flex-1 items-center justify-center gap-1 rounded-xl border border-[#e4e2f0] bg-white text-sm font-bold text-slate-600 disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          onClick={() => (isLast ? close() : step(1))}
          className="flex h-11 flex-[2] items-center justify-center gap-1 rounded-xl bg-[#5a63df] text-sm font-bold text-white active:scale-[0.99]"
        >
          {isLast ? 'Done' : 'Next trap'}
          {!isLast && <ChevronRight size={16} aria-hidden="true" />}
        </button>
      </div>
      <button
        type="button"
        onClick={seeInTest}
        className="mt-2 py-1.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400"
      >
        See Q{trap.number} in the test
      </button>
    </div>
  );
}

function BackToTraps({ review }) {
  return (
    <div className="fixed inset-x-3 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] z-[60] flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 shadow-sm dark:border-amber-400/25 dark:bg-[#1d1a12]">
      <Headphones
        size={14}
        className="shrink-0 text-amber-700 dark:text-amber-300"
        aria-hidden="true"
      />
      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
        Q{review.selected?.number} trap
      </span>
      <span className={cn(MICRO, 'text-slate-400')}>
        {review.selectedIndex + 1}/{review.traps.length}
      </span>
      <button
        type="button"
        onClick={review.backToTraps}
        className="ml-auto rounded-lg bg-[#5a63df] px-3 py-1.5 text-[11px] font-bold text-white"
      >
        Back to traps
      </button>
    </div>
  );
}

/** Phone: one trap per screen, opened from the result card or the trap bar. */
export default function ListeningTrapWalkthrough() {
  const review = useListeningTraps();
  if (!review?.selected) return null;
  if (!review.isMobile) return null;
  if (review.walkthroughOpen)
    return createPortal(<WalkthroughSheet review={review} />, document.body);
  if (review.returnOffered) return createPortal(<BackToTraps review={review} />, document.body);
  return null;
}
