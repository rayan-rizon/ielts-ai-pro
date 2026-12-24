import { fixKey } from './FixRow';

/** Puts a correction in the draft and ticks it, so the two stay in step. */
export function useDraftFix({ onRevise, onApplyCorrection, fixed }) {
  if (!onRevise || !onApplyCorrection) return undefined;
  return (fix) => {
    onApplyCorrection({
      ...fix.annotation,
      originalText: fix.annotation?.originalText ?? fix.original,
      replacementText: fix.annotation?.replacementText ?? fix.replacement,
    });
    if (!fixed.fixed.includes(fixKey(fix))) fixed.toggle(fixKey(fix));
  };
}
