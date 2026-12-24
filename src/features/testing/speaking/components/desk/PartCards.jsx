import React from 'react';
import { cn } from '@/lib/cn';
import { bandText } from '@/features/testing/report-desk/deskModel';
import { lengthText } from './deskValues';

/** One speech bubble for each answer. It fills up as the answer nears the goal at its top. */
function Bubbles({ answers }) {
  return (
    <span className={cn('rd-pv', answers.length > 5 && 'rd-many')} aria-hidden="true">
      {answers.map((answer, index) => (
        <span key={answer.id}>
          <i
            className={cn('rd-rise', !answer.tooShort && 'rd-ok')}
            style={{ height: `${Math.max(8, (answer.ratio ?? 0) * 100)}%`, '--i': index }}
          />
        </span>
      ))}
    </span>
  );
}

function Length({ t, part }) {
  const { answers, average, goal, longEnough, corrections } = part;
  const several = answers.length > 1;
  const length = lengthText(t, average);
  const single = longEnough ? t('legendOk') : t('legendShort');
  return (
    <span className="rd-ptbody">
      <Bubbles answers={answers} />
      <span className="rd-ptfacts rd-num">
        <small className="rd-ptgoal">{t('goalOf', { value: lengthText(t, goal) })}</small>
        <b>{several ? t('averageOf', { value: length }) : length}</b>
        <small className={cn('rd-ptstate', longEnough > 0 && 'rd-ok')}>
          {several ? t('longEnoughOf', { good: longEnough, total: answers.length }) : single}
        </small>
        {corrections > 0 && <small>{t('toFixCount', { count: corrections })}</small>}
      </span>
    </span>
  );
}

function PartBand({ t, band }) {
  if (band === null) return <small className="rd-ptband">{t('notMeasured')}</small>;
  return (
    <span className="rd-ptband">
      <small>{t('bandLabel')}</small>
      <strong className="rd-num">{bandText(band)}</strong>
    </span>
  );
}

function PartCard({ t, part, chosen, onChoose }) {
  const { number, answers, band } = part;
  const empty = answers.length === 0;
  return (
    <button
      type="button"
      className={cn('rd-pt', part.raiseFirst && 'rd-low')}
      aria-pressed={chosen}
      disabled={empty}
      onClick={() => onChoose(number)}
    >
      <span className="rd-pthead">
        <b>
          {t('partN', { n: number })} <small>{t(`part${number}Name`)}</small>
        </b>
        {part.raiseFirst && <span className="rd-first">{t('raiseFirst')}</span>}
        <PartBand t={t} band={band} />
      </span>
      {empty ? <small>{t('noAnswers')}</small> : <Length t={t} part={part} />}
    </button>
  );
}

/** How each part went: its band, and each answer against the goal. One note, for the open part. */
export function PartCards({ t, parts, activePart, onChoose }) {
  const open = parts.find((part) => part.number === activePart);
  const note = open?.note || (open?.band === null && t('noPartBand'));
  return (
    <>
      <div className="rd-pts">
        {parts.map((part) => (
          <PartCard
            key={part.number}
            t={t}
            part={part}
            chosen={part.number === activePart}
            onChoose={onChoose}
          />
        ))}
      </div>
      {note && (
        <p key={activePart} className="rd-ptnote rd-swap" dir="auto">
          <b>{t('partN', { n: activePart })}:</b> {note}
        </p>
      )}
    </>
  );
}
