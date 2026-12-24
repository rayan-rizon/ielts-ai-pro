import React from 'react';
import { WordSwaps } from '@/features/testing/report-desk/components/DeskTail';

/**
 * The marker's own word swaps first, then everyday words the learner said, each
 * with a more exact one. Tests marked before swaps were saved get only the second.
 */
export function BetterWords({ t, content, headingId }) {
  const { swaps, choices } = content;
  const words = [
    ...swaps.map((word) => ({ ...word, context: word.reason })),
    ...choices.map(({ count, ...choice }) => ({
      ...choice,
      keep: true,
      reason: t('saidTimes', { count }),
    })),
  ];
  if (!words.length) {
    return (
      <section className="rd-card" aria-labelledby={headingId}>
        <h2 className="rd-h2" id={headingId}>
          {t('insteadTitle')}
        </h2>
        <p className="rd-lead">{t('wordsNone')}</p>
      </section>
    );
  }
  return (
    <WordSwaps
      t={t}
      source="Speaking"
      headingId={headingId}
      words={words}
      lead={swaps.length ? undefined : t('wordsSimple')}
    />
  );
}
