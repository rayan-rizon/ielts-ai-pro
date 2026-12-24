import React, { useState } from 'react';
import { cn } from '@/lib/cn';
import { bandText, buildStairs, nextBand, toBand } from '../deskModel';
import { ScoreColumns, ScoreRings } from './ScoreViews';
import { Switch } from './deskUi';

const Climber = () => (
  <svg
    width="45"
    height="62"
    viewBox="0 0 62 86"
    fill="none"
    stroke="currentColor"
    strokeWidth="9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="33" cy="12" r="10" fill="currentColor" stroke="none" />
    <path d="M30 32L27 53" strokeWidth="15" />
    <path d="M27 56L34 67L29 81M26 56L20 69L9 80" strokeWidth="8" />
    <path d="M33 33L43 43L54 38M27 33L15 43L16 54" strokeWidth="6.5" />
  </svg>
);

const Flag = () => (
  <svg width="27" height="34" viewBox="0 0 36 46" aria-hidden="true">
    <path d="M5 3v43" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <path d="M7 4h26l-7 9 7 9H7z" fill="currentColor" />
  </svg>
);

const STEP_LABELS = { last: 'stepLast', now: 'stepNow', next: 'stepNext', target: 'stepTarget' };

function Step({ t, step, index }) {
  const now = step.kind === 'now';
  return (
    <li
      className={cn('rd-st', now && 'rd-now', ['next', 'target'].includes(step.kind) && 'rd-ahead')}
      style={{ '--h': step.height, '--i': index }}
    >
      {now && (
        <span className="rd-fig">
          <Climber />
        </span>
      )}
      {step.kind === 'target' && (
        <span className="rd-flag">
          <Flag />
        </span>
      )}
      <strong className="rd-num">{bandText(step.band)}</strong>
      <span>{t(step.reached ? 'stepReached' : STEP_LABELS[step.kind])}</span>
    </li>
  );
}

function headline(t, score, target) {
  const goal = toBand(target);
  const values = { band: bandText(score) };
  if (score >= 9) return t('headTop', values);
  if (goal !== null && score >= goal) return t('headReached', values);
  return t('headNext', { ...values, next: bandText(nextBand(score, goal)) });
}

const listed = (t, names) => new Intl.ListFormat(t.language, { type: 'conjunction' }).format(names);

/** What the lowest scores are, in one sentence. */
function advice(t, rows, raise) {
  const names = rows.filter((row) => raise.includes(row.id)).map((row) => row.label);
  const scored = rows.filter((row) => row.score !== null);
  if (scored.length > 1 && scored.every((row) => row.score === scored[0].score))
    return t('raiseLevel');
  if (names.length === 1) return t('raiseOne', { skill: names[0] });
  if (!names.length) return '';
  return t('raiseSome', {
    skills: listed(t, names),
  });
}

/** What raising the lowest scores would do to the band, or a plain title. */
function scoresTitle(t, rows, reach) {
  const names = rows.filter((row) => row.to !== null).map((row) => row.label);
  const fitsTitle = [1, 2].includes(names.length);
  if (!reach || !fitsTitle) return t('scoresTitle');
  return t('reachTitle', {
    skill: listed(t, names),
    band: bandText(reach.to),
    next: bandText(reach.overall),
  });
}

/** The four scores as rings or columns. */
function ScorePanel({ t, score, target, rows, reach, onPick, onOverall }) {
  const [view, setView] = useState('rings');
  const goal = toBand(target);
  const hint = goal === null ? t('ringNine') : t('ringTarget', { band: bandText(goal) });
  const raising = rows.some((row) => row.to !== null);
  return (
    <div className={cn('rd-scores', view === 'columns' ? 'rd-night' : 'rd-dialed')}>
      <div className="rd-hd">
        <h2 className="rd-h2">{scoresTitle(t, rows, reach)}</h2>
        <Switch
          label={t('viewGroup')}
          value={view}
          onChange={setView}
          options={[
            { value: 'rings', label: t('viewRings') },
            { value: 'columns', label: t('viewColumns') },
          ]}
        />
      </div>
      {view === 'rings' ? (
        <ScoreRings
          t={t}
          rows={rows}
          overall={score}
          overallLabel={t('bandLabel')}
          onPick={onPick}
          onOverall={onOverall}
        />
      ) : (
        <ScoreColumns t={t} rows={rows} target={target} onPick={onPick} />
      )}
      <p className="rd-small rd-hint">
        {view === 'rings' ? hint : ''} {raising && t('orangeHint')}
      </p>
    </div>
  );
}

function Climb({ t, score, previous, target, summary, tag, note, dateLabel }) {
  const stairs = buildStairs({ score, previous, target });
  return (
    <div className="rd-climb">
      <h2>{headline(t, score, target)}</h2>
      <p className="rd-lead">{summary}</p>
      {(tag || dateLabel) && (
        <p className="rd-small" style={{ marginTop: 8 }}>
          {tag && <span className="rd-tag">{tag}</span>} {dateLabel}
        </p>
      )}
      {note && (
        <p className="rd-small" style={{ marginTop: 6, maxWidth: '44ch' }}>
          {note}
        </p>
      )}
      <ol className="rd-stairs">
        {stairs.map((step, index) => (
          <Step key={step.kind} t={t} step={step} index={index} />
        ))}
      </ol>
    </div>
  );
}

/**
 * The top of both reports: where this test sits on the way to the target, and
 * beside it the four scores, or `children` when there is something else to show.
 */
export function DeskHero({
  rows = [],
  raise = [],
  reach = null,
  summary,
  onPick,
  children,
  ...climb
}) {
  const { t, overallLabel } = climb;
  return (
    <section className="rd-hero" aria-label={overallLabel}>
      <Climb {...climb} summary={summary ?? advice(t, rows, raise)} />
      {children ?? <ScorePanel {...climb} rows={rows} reach={reach} onPick={onPick} />}
    </section>
  );
}
