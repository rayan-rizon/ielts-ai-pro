import React, { useState } from 'react';
import { cn } from '@/lib/cn';
import { ENGLISH, PenMark } from '@/features/testing/report-desk/components/deskUi';
import { paragraphName } from '../components/paragraphName';
import { GROUP_LABELS, MARK_GROUPS } from './writingDeskModel';

const LONGEST_PEN = 30;
const isPen = ({ original, replacement }) =>
  Boolean(replacement) && Math.max(original.length, replacement.length) <= LONGEST_PEN;

const showsFix = (filter, fix) => ['all', fix?.group].includes(filter);

function Mark({ text, fix, order }) {
  if (fix.replacement) return <PenMark wrong={text} right={fix.replacement} order={order} />;
  return <span className="rd-idea">{text}</span>;
}

function Piece({ t, piece, filter, order }) {
  const { fix, good, text } = piece;
  if (fix) return showsFix(filter, fix) ? <Mark text={text} fix={fix} order={order} /> : text;
  if (good && filter === 'all')
    return (
      <span className="rd-good">
        {text}
        <span className="rd-sr"> ({t('filterGood')})</span>
      </span>
    );
  return text;
}

function Paragraph({ t, entry, on, filter, onChoose }) {
  const penned = entry.marks.some((fix) => isPen(fix) && showsFix(filter, fix));
  return (
    // The whole paragraph is a shortcut for the mouse; its heading is the real button.
    <div
      className={cn('rd-pa', on && 'rd-on')}
      data-paragraph={entry.index}
      onClick={() => onChoose(entry.index)}
    >
      <button
        type="button"
        className="rd-pahead"
        aria-pressed={on}
        onClick={(event) => {
          event.stopPropagation();
          onChoose(entry.index);
        }}
      >
        {paragraphName(t, entry)}
        <em className="rd-num">
          {entry.marks.length ? t('toFixCount', { count: entry.marks.length }) : t('marksNone')}
        </em>
      </button>
      <p className={cn('rd-essay', penned && 'rd-pen')} {...ENGLISH}>
        {entry.pieces.map((piece, index) => (
          <Piece key={index} t={t} piece={piece} filter={filter} order={index} />
        ))}
      </p>
    </div>
  );
}

function Filters({ t, sheet, filter, onFilter }) {
  const options = [
    { id: 'all', label: t('marksAll'), count: sheet.all.length },
    ...MARK_GROUPS.map((id) => ({ id, label: t(GROUP_LABELS[id]), count: sheet.counts[id] })),
  ].filter((option) => option.count > 0);
  if (options.length < 2) return null;
  return (
    <div className="rd-filters" role="group" aria-label={t('filterGroup')}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.id === filter}
          onClick={() => onFilter(option.id)}
        >
          {option.label} <span className="rd-num">{option.count}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * The learner's whole essay, corrected in place, one paragraph open at a time.
 * `detail` opens under that paragraph when there is no room for it beside the essay.
 */
export function EssaySheet({ t, sheet, question, current, onChoose, detail = null }) {
  const [filter, setFilter] = useState('all');
  const [asking, setAsking] = useState(false);
  return (
    <section className="rd-card rd-sheet" aria-labelledby="desk-essay">
      <div className="rd-hd">
        <h2 className="rd-h2" id="desk-essay">
          {t('markedTitle')}
        </h2>
        {question && (
          <button
            type="button"
            className="rd-b"
            aria-expanded={asking}
            onClick={() => setAsking((open) => !open)}
          >
            {t(asking ? 'questionHide' : 'questionShow')}
          </button>
        )}
      </div>
      {asking && <div className="rd-question rd-swap">{question}</div>}
      <Filters t={t} sheet={sheet} filter={filter} onFilter={setFilter} />
      {sheet.paragraphs.map((entry) => (
        <React.Fragment key={entry.index}>
          <Paragraph
            t={t}
            entry={entry}
            on={entry.index === current}
            filter={filter}
            onChoose={onChoose}
          />
          {detail && entry.index === current && <div className="rd-inline">{detail}</div>}
        </React.Fragment>
      ))}
    </section>
  );
}
