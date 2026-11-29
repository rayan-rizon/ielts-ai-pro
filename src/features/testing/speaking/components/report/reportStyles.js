/** Buttons and focus treatment come from the Writing report so both reports match. */
export {
  FOCUS_RING,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
  TEXT_BUTTON,
} from '@/features/testing/writing/report/components/reportStyles';

/** Status colour for a measured length against its target. */
export const LENGTH_TONE = {
  ok: 'bg-[rgb(var(--panel-accent))]',
  short: 'bg-[rgb(var(--signal-warn))]',
  'very-short': 'bg-[rgb(var(--signal-fault))]',
  unknown: 'bg-slate-300 dark:bg-white/20',
};

/** Second-level heading for the report's big sections, below the verdict and above the cards. */
export const SECTION_HEADING =
  'text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[#12142b] dark:text-white';

/** Same two-tone pairing as the Writing report: what you said (warm) beside the stronger version (green). */
export const NOW_BOX = 'bg-[#fbfaf6] dark:bg-[#f0b54a]/[0.06]';
export const NOW_TITLE = 'text-[#7a4f0c] dark:text-[#f5c870]';
export const GOAL_BOX = 'bg-[#f6f9f7] dark:bg-[#7fe0bb]/[0.06]';
export const GOAL_TITLE = 'text-[#0b6b4c] dark:text-[#7fe0bb]';
