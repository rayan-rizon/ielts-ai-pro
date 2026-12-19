/** Labels, signal tones and text colours for each way a learner met a trap. */
export const TRAP_STATUS = {
  fell: { label: 'Fell for it', tone: 'fault' },
  avoided: { label: 'Avoided', tone: 'ok' },
  skipped: { label: 'Skipped', tone: 'warn' },
};

export const STATUS_TEXT = {
  fell: 'text-[rgb(var(--signal-fault))]',
  avoided: 'text-[rgb(var(--signal-ok))]',
  skipped: 'text-[rgb(var(--signal-warn))]',
};

export function formatClipTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${minutes}:${remainder}`;
}
