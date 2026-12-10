import React from 'react';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM } from '@/features/dashboard/components/primitives';

// Shared look for the grouped "book" cards (IELTS 14–21, Test 1–4 rows) used by
// the Reading and Listening grids. Only Resume is filled: one strong action per
// card at most, so the learner sees where they left off.

const ROW_BTN_BASE =
  'flex h-7 min-w-[64px] shrink-0 items-center justify-center gap-1 rounded-md px-2.5 text-[11px] font-bold transition-colors duration-150 active:scale-[0.98] cursor-pointer';

export const ROW_RESUME_BTN = cn(ROW_BTN_BASE, 'bg-[#5a63df] text-white hover:bg-[#484FB2]');

export const ROW_START_BTN = cn(
  ROW_BTN_BASE,
  'border border-[#5a63df]/30 bg-[#5a63df]/[0.05] text-[#5a63df] hover:border-[#5a63df]/50 hover:bg-[#5a63df]/[0.10] dark:border-[#8f97ff]/30 dark:bg-[#8f97ff]/[0.08] dark:text-[#b4b9ff] dark:hover:bg-[#8f97ff]/[0.14]'
);

export const ROW_RESULTS_BTN = cn(
  ROW_BTN_BASE,
  'border border-[#e4e2f0] bg-white text-slate-700 hover:border-[#5a63df]/35 hover:text-[#5a63df] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:text-[#b4b9ff]'
);

export const ROW_ICON_BTN =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors duration-150 hover:bg-[#5a63df]/[0.08] hover:text-[#5a63df] active:scale-[0.98] dark:text-slate-500 dark:hover:bg-white/8 dark:hover:text-[#b4b9ff] cursor-pointer';

/** Keeps rows without a restart button aligned with the ones that have it. */
export const RowIconSpacer = () => <div className="h-7 w-7 shrink-0" aria-hidden="true" />;

export function getRowState(test, sessions) {
  const session = sessions.find((s) => s.passage_id === test.id);
  if (!session) return 'new';
  return session.is_completed ? 'done' : 'active';
}

const SEGMENT_TONE = {
  done: 'bg-[rgb(var(--signal-ok))]',
  active: 'bg-[#5a63df]',
  new: 'bg-[#e4e2f0] dark:bg-white/10',
};

/** "2/4" with one segment per test: green done, accent in progress, hairline untouched. */
export function BookProgress({ tests, sessions }) {
  const states = tests.map((t) => getRowState(t, sessions));
  const done = states.filter((s) => s === 'done').length;
  return (
    <div
      className="flex shrink-0 flex-col items-end gap-1"
      aria-label={`${done} of ${tests.length} tests completed`}
    >
      <span className={cn(NUM, 'text-[11px] font-bold text-slate-700 dark:text-slate-200')}>
        {done}
        <span className="text-slate-400 dark:text-slate-500">/{tests.length}</span>
      </span>
      <div className="flex gap-0.5" aria-hidden="true">
        {states.map((state, i) => (
          <span key={i} className={cn('h-1 w-3 rounded-full', SEGMENT_TONE[state])} />
        ))}
      </div>
    </div>
  );
}

function formatScore(score) {
  if (typeof score === 'number') return score.toFixed(1);
  return score ?? '—';
}

/** One quiet line under the test name: band, progress, or what's left to do. */
export function TestRowStatus({ isLocked, isCompleted, isResuming, progress, score, test }) {
  const base = 'block truncate text-[10px] leading-tight';
  if (isLocked) {
    return (
      <span
        className={cn(
          base,
          'flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400'
        )}
      >
        <Lock className="h-2.5 w-2.5 shrink-0" /> Pro
      </span>
    );
  }
  if (isCompleted) {
    return (
      <span className={cn(base, 'font-semibold text-[rgb(var(--signal-ok))]')}>
        Band <span className={NUM}>{formatScore(score)}</span>
      </span>
    );
  }
  if (isResuming) {
    return (
      <span className={cn(base, 'font-semibold text-[#5a63df] dark:text-[#a9afff]')}>
        <span className={NUM}>{progress}%</span> done
      </span>
    );
  }
  let label = 'Not started';
  if (test?.free_starter) label = 'Free starter';
  else if (test?.partly_practised) label = 'Partly practised';
  return <span className={cn(base, MUTED)}>{label}</span>;
}
