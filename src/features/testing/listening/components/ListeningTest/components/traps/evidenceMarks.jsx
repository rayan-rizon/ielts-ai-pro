import React from 'react';

const TRAP_MARK =
  'rounded-sm bg-amber-100 font-semibold text-amber-950 underline decoration-2 underline-offset-2 dark:bg-amber-500/25 dark:text-amber-200';
const ANSWER_MARK =
  'rounded-sm bg-emerald-100 font-semibold text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-200';

const escapePattern = (phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Wraps the trap phrase (underlined amber) and the answer phrase (green) in a
 * spoken line. Shared by the audioscript and the trap card so both read alike.
 */
export function markEvidence(text, replay) {
  if (!replay) return text;
  const { trapPhrase, answerPhrase } = replay;
  const phrases = [trapPhrase, answerPhrase].filter(Boolean);
  if (!phrases.length) return text;
  const pattern = new RegExp('(' + phrases.map(escapePattern).join('|') + ')', 'gi');
  return text.split(pattern).map((wording, index) => {
    if (index % 2 === 0) return wording;
    const isTrap = wording.toLowerCase() === trapPhrase?.toLowerCase();
    return (
      <mark
        key={index}
        data-listening-evidence={isTrap ? 'trap' : 'answer'}
        className={isTrap ? TRAP_MARK : ANSWER_MARK}
      >
        {wording}
      </mark>
    );
  });
}
