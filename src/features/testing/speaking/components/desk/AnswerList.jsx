import React, { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';
import { ENGLISH } from '@/features/testing/report-desk/components/deskUi';
import { ANSWER_FILTERS } from '../../utils/speakingDeskModel';
import { answerLength } from './deskValues';

const FILTER_LABELS = { all: 'filterAll', short: 'filterShort', fixes: 'filterFixes' };

function LengthRing({ answer }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" strokeWidth="5" aria-hidden="true">
      <circle className="rd-track" cx="18" cy="18" r="14" stroke="var(--rd-tint2)" />
      {answer.ratio > 0 && (
        <circle
          className={cn('rd-ring', !answer.tooShort && 'rd-ok')}
          cx="18"
          cy="18"
          r="14"
          pathLength="100"
          strokeLinecap="round"
          strokeDasharray={`${answer.ratio * 100} 200`}
          transform="rotate(-90 18 18)"
        />
      )}
    </svg>
  );
}

export const answerName = (t, answer) =>
  answer.isLongTurn ? t('longTalk') : t('questionN', { n: answer.number });

function Row({ t, answer, current, basis, onChoose, rowRef }) {
  return (
    <li>
      <button
        ref={rowRef}
        type="button"
        className="rd-q"
        aria-current={current ? 'true' : undefined}
        onClick={() => onChoose(answer)}
      >
        <LengthRing answer={answer} />
        <span className="rd-clamp" {...(answer.question ? ENGLISH : {})}>
          {answer.question || answerName(t, answer)}
        </span>
        <small className="rd-num">{answerLength(t, answer, basis)}</small>
      </button>
    </li>
  );
}

/** One part's questions as numbers, where a list would push the answer off the screen. */
export function QuestionStrip({ t, answers, currentId, basis, onChoose }) {
  if (answers.length < 2) return null;
  return (
    <div
      className="rd-strip"
      role="group"
      aria-label={t('answersCount', { count: answers.length })}
    >
      {answers.map((answer) => (
        <button
          key={answer.id}
          type="button"
          className="rd-qn"
          aria-current={answer.id === currentId ? 'true' : undefined}
          aria-label={`${answerName(t, answer)}, ${answerLength(t, answer, basis)}`}
          onClick={() => onChoose(answer)}
        >
          <LengthRing answer={answer} />
          <b className="rd-num">{answer.number}</b>
        </button>
      ))}
    </div>
  );
}

/** Keeps the open answer's row in view inside the list, never moving the page. */
function useRowInView(currentId) {
  const list = useRef(null);
  const row = useRef(null);
  useEffect(() => {
    const box = list.current;
    const node = row.current;
    if (!box || !node) return;
    const top = node.offsetTop - 60;
    const bottom = node.offsetTop + node.offsetHeight + 50 - box.clientHeight;
    if (box.scrollTop > top) box.scrollTop = top;
    else if (box.scrollTop < bottom) box.scrollTop = bottom;
  }, [currentId]);
  return { list, row };
}

export function AnswerList({ t, parts, currentId, basis, filter, onFilter, onChoose }) {
  const { list, row } = useRowInView(currentId);
  const all = parts.flatMap((part) => part.answers);
  const groups = parts
    .map((part) => ({ ...part, shown: part.answers.filter(ANSWER_FILTERS[filter]) }))
    .filter((part) => part.shown.length);
  return (
    <div className="rd-list">
      <nav ref={list} aria-label={t('answersTitle')}>
        <div className="rd-chips" role="group" aria-label={t('answersSub')}>
          {Object.keys(FILTER_LABELS).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => onFilter(id)}
            >
              {t(FILTER_LABELS[id])}{' '}
              <span className="rd-num">{all.filter(ANSWER_FILTERS[id]).length}</span>
            </button>
          ))}
        </div>
        {groups.length === 0 && <p className="rd-small">{t('filterEmpty')}</p>}
        {groups.map((part) => (
          <React.Fragment key={part.number}>
            <h4>
              {t('partN', { n: part.number })}{' '}
              <small className="rd-num">{t('answersCount', { count: part.shown.length })}</small>
            </h4>
            <ul>
              {part.shown.map((answer) => (
                <Row
                  key={answer.id}
                  t={t}
                  answer={answer}
                  basis={basis}
                  current={answer.id === currentId}
                  rowRef={answer.id === currentId ? row : undefined}
                  onChoose={onChoose}
                />
              ))}
            </ul>
          </React.Fragment>
        ))}
      </nav>
    </div>
  );
}
