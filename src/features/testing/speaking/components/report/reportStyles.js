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
