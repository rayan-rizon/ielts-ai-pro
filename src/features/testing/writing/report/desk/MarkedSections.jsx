import React from 'react';
import { Check } from 'lucide-react';
import { paragraphName } from '../components/paragraphName';
import { GROUP_LABELS, MARK_GROUPS } from './writingDeskModel';

const COLOURS = { grammar: 'rd-kg', words: 'rd-kw', clarity: 'rd-kc' };
export const MarkKey = ({ t }) => (
  <p className="rd-key">
    {MARK_GROUPS.map((group) => (
      <span key={group}>
        <i className={COLOURS[group]} aria-hidden="true" />
        {t(GROUP_LABELS[group])}
      </span>
    ))}
  </p>
);

/** One dot per fix, coloured by kind. */
const Dots = ({ counts }) => (
  <span className="rd-dots" aria-hidden="true">
    {MARK_GROUPS.flatMap((group) =>
      Array.from({ length: counts[group] }, (_, index) => (
        <i key={`${group}${index}`} className={`${COLOURS[group]} rd-pop`} />
      ))
    )}
  </span>
);

/** The share of each kind of fix, as one bar. */
export const MarkSplit = ({ counts }) => (
  <span className="rd-split" aria-hidden="true">
    {MARK_GROUPS.filter((group) => counts[group]).map((group) => (
      <i key={group} className={`${COLOURS[group]} rd-grow`} style={{ flex: counts[group] }} />
    ))}
  </span>
);

/** Every paragraph with its fixes; choosing one opens it in the essay. */
export function SectionButtons({ t, paragraphs, current, onChoose }) {
  return (
    <div className="rd-secs">
      {paragraphs.map((entry) => (
        <button
          key={entry.index}
          type="button"
          aria-pressed={current === undefined ? undefined : entry.index === current}
          onClick={() => onChoose(entry.index)}
        >
          <b>{paragraphName(t, entry)}</b>
          {entry.marks.length > 0 ? (
            <>
              <Dots counts={entry.counts} />
              <small>{t('toFixCount', { count: entry.marks.length })}</small>
              <span className="rd-sr">{t('dotsAria', entry.counts)}</span>
            </>
          ) : (
            <small className="rd-clean">
              <Check size={18} strokeWidth={3} aria-hidden="true" />
              {t('sectionClean')}
            </small>
          )}
        </button>
      ))}
    </div>
  );
}
