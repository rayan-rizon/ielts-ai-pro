import React, { useMemo } from 'react';
import { ENGLISH, Seen } from '@/features/testing/report-desk/components/deskUi';
import { analyzeWriting } from '../../utils/writingCoaching';
import { overusedWords } from '../../utils/overusedWords';
import { adviceForRepeatedWord } from '../../utils/repeatedWordAdvice';
import { chartLabels } from '../reportViewModel';

const MOST_PIPS = 8;

/** One bar for each use, so a word used five times looks like five. */
const Pips = ({ count }) => (
  <span className="rd-pips" aria-hidden="true">
    {Array.from({ length: Math.min(count, MOST_PIPS) }, (_, index) => (
      <i key={index} className="rd-pop" style={{ '--i': index }} />
    ))}
  </span>
);

function UsedWord({ t, word, count }) {
  const { alternatives } = adviceForRepeatedWord({ word, count });
  return (
    <li>
      <b {...ENGLISH}>{word}</b>
      <span>
        <Pips count={count} />
        <small className="rd-num">{t('wlTimes', { count })}</small>
        {alternatives.length > 0 && (
          <p>
            {t('wlAlsoSay')} <bdi {...ENGLISH}>{alternatives.join(', ')}</bdi>
          </p>
        )}
      </span>
    </li>
  );
}

function Linking({ t, linking }) {
  if (!linking.length) return <p className="rd-lead">{t('wlNoLinking')}</p>;
  return (
    <dl className="rd-linking">
      {linking.map(({ category, phrases }) => (
        <div key={category}>
          <dt {...ENGLISH}>{phrases.join(', ')}</dt>
          <dd>{t(`link${category}`)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Which words the learner leans on, and how they link ideas, beside the essay. */
export function WordUse({ t, content, feedback }) {
  const { essayText, taskType } = content;
  const { taskPrompt, vocabularyEnhancements } = feedback;
  const analysis = useMemo(() => analyzeWriting(essayText, taskPrompt), [essayText, taskPrompt]);
  const repeated = overusedWords(analysis, vocabularyEnhancements || [], chartLabels(feedback));
  if (!essayText) return null;
  return (
    <Seen className="rd-card" aria-labelledby="desk-use">
      {repeated.length > 0 && (
        <>
          <h3 className="rd-h4">{t('wlUsedALot')}</h3>
          <p className="rd-small">
            {t(taskType === 'Task 1' ? 'wlRepeatNoteChart' : 'wlRepeatNote')}
          </p>
          <ul className="rd-used">
            {repeated.map(({ word, count }) => (
              <UsedWord key={word} t={t} word={word} count={count} />
            ))}
          </ul>
        </>
      )}
      <h3 className="rd-h4" id="desk-use">
        {t('wlLinkingTitle')}
      </h3>
      <Linking t={t} linking={analysis.linking} />
    </Seen>
  );
}
