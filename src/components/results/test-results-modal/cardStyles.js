import { cn } from '@/lib/cn';

/** Text, shape and answer-cell colours for each outcome, shared by both tabs. */
export const OUTCOME = {
  correct: {
    label: 'Correct',
    ink: 'text-[rgb(var(--rc-ok-ink))] dark:text-[rgb(var(--rc-ok-ink))]',
    fill: 'bg-[rgb(var(--rc-ok))]',
    cell: 'border-[rgb(var(--rc-ok)/0.32)] bg-[rgb(var(--rc-ok)/0.11)] text-[rgb(var(--rc-ok-ink))]',
  },
  wrong: {
    label: 'Incorrect',
    ink: 'text-[rgb(var(--rc-bad-ink))] dark:text-[rgb(var(--rc-bad-ink))]',
    fill: 'bg-[rgb(var(--rc-bad))]',
    // Twice the tint of a right answer, so the two differ in depth as well as hue.
    cell: 'border-[rgb(var(--rc-bad)/0.35)] bg-[rgb(var(--rc-bad)/0.2)] text-[rgb(var(--rc-bad-ink))]',
  },
  skipped: {
    label: 'Skipped',
    ink: 'text-[rgb(var(--rc-skip-ink))] dark:text-[rgb(var(--rc-skip-ink))]',
    fill: 'bg-[rgb(var(--rc-skip))]',
    cell: 'border-dashed border-[rgb(var(--rc-skip)/0.7)] bg-[rgb(var(--rc-skip)/0.12)] text-[rgb(var(--rc-skip-ink))]',
  },
  unknown: {
    label: 'Not recorded',
    ink: 'text-slate-500 dark:text-slate-400',
    fill: 'bg-slate-300 dark:bg-slate-600',
    cell: 'border-[#e4e2f0] bg-[#f4f3fb] text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400',
  },
};
export const OUTCOME_ORDER = ['correct', 'wrong', 'skipped'];

/** Coloured text repeats its colour for dark, or the muted `dark:` one would win. */
export const BODY = 'text-xs leading-4 text-slate-500 dark:text-slate-400';
export const STRONG = 'text-slate-900 dark:text-slate-50';
export const RULE = 'border-[#e4e2f0] dark:border-white/[0.09]';
export const ACCENT_INK = 'text-[rgb(var(--rc-accent-ink))] dark:text-[rgb(var(--rc-accent-ink))]';
export const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--rc-accent))]';
const PRESS =
  'transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.96] motion-reduce:transform-none';

export const PRIMARY_BUTTON = cn(
  PRESS,
  FOCUS,
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#5a63df] px-4 text-[13px] font-bold text-white hover:bg-[#4a52c9] disabled:pointer-events-none disabled:opacity-55 sm:h-9'
);
export const QUIET_BUTTON = cn(
  PRESS,
  FOCUS,
  RULE,
  STRONG,
  'inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border bg-white px-4 text-[13px] font-bold hover:bg-[#f4f3fb] disabled:pointer-events-none disabled:opacity-55 sm:h-9 dark:bg-white/[0.05] dark:hover:bg-white/10'
);

export const delay = (ms) => ({ '--rc-delay': `${ms}ms` });
