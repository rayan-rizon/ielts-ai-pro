import React from 'react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import PracticeSkillLink from '@/features/skill-lab/components/PracticeSkillLink';
import { ResultCard, Swatch } from './cardParts';
import {
  ACCENT_INK,
  BODY,
  OUTCOME,
  OUTCOME_ORDER,
  PRIMARY_BUTTON,
  RULE,
  STRONG,
  delay,
} from './cardStyles';
import { deriveAnswerFacts } from './resultOverview';
import { formatClock } from './resultInsights';
import { bandDescriptor, resolveTimeSpent } from './resultStats';
import { IMPROVEMENT_TIPS } from './utils';

const oneDecimal = (value) => Number(value || 0).toFixed(1);

const RADIUS = 84;
const BANDS = Array.from({ length: 9 }, (_, index) => index);
const onArc = (band, radius) => {
  const angle = Math.PI * (1 - band / 9);
  return [98 + radius * Math.cos(angle), 102 - radius * Math.sin(angle)];
};
const arcBetween = (from, to) =>
  `M${onArc(from, RADIUS).join(' ')}A${RADIUS} ${RADIUS} 0 0 1 ${onArc(to, RADIUS).join(' ')}`;

function ScaleLabel({ x, y, className, children }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      className={cn(NUM, 'text-[10px] font-bold', className)}
    >
      {children}
    </text>
  );
}

/** The 0 to 9 scale, one block per band. The tinted stretch is the step to the next band. */
function BandScale({ band, nextBand }) {
  const maskId = React.useId();
  const [labelX, labelY] = onArc(nextBand || 0, RADIUS + 16);
  return (
    <svg viewBox="-12 -8 220 126" className="block w-full" aria-hidden="true">
      <mask id={maskId} maskUnits="userSpaceOnUse" x="-12" y="-8" width="220" height="126">
        {BANDS.map((start) => (
          <path
            key={start}
            d={arcBetween(start + 0.06, start + 0.94)}
            fill="none"
            stroke="white"
            strokeWidth="13"
          />
        ))}
      </mask>
      <g mask={`url(#${maskId})`} fill="none" strokeWidth="13">
        <path d={arcBetween(0, 9)} stroke="rgb(var(--rc-track))" />
        {nextBand && <path d={arcBetween(band, nextBand)} stroke="rgb(var(--rc-accent) / 0.4)" />}
        {band > 0 && (
          <path
            className="rc-draw"
            style={delay(150)}
            pathLength="1"
            d={arcBetween(0, band)}
            stroke="rgb(var(--rc-accent))"
          />
        )}
      </g>
      <ScaleLabel x={14} y={112} className="fill-slate-500 dark:fill-slate-400">
        0
      </ScaleLabel>
      <ScaleLabel x={182} y={112} className="fill-slate-500 dark:fill-slate-400">
        9
      </ScaleLabel>
      {nextBand && nextBand < 9 && (
        <ScaleLabel x={labelX} y={labelY} className="fill-[rgb(var(--rc-accent-ink))]">
          {oneDecimal(nextBand)}
        </ScaleLabel>
      )}
    </svg>
  );
}

function nextStep(nextRow) {
  if (!nextRow) return 'Top of the scale';
  const marks = nextRow.more === 1 ? 'mark' : 'marks';
  return `${nextRow.more} more ${marks} for band ${oneDecimal(nextRow.band)}`;
}

function BandGauge({ band, nextRow }) {
  return (
    <div className="relative mx-auto my-auto w-full max-w-[290px]">
      <BandScale band={band} nextBand={nextRow?.band} />
      <div className="absolute inset-x-0 bottom-1 text-center">
        <p className={cn(NUM, STRONG, 'text-5xl font-extrabold leading-none')}>
          {oneDecimal(band)}
        </p>
        <p className={cn(ACCENT_INK, 'mt-1.5 text-[13px] font-bold leading-[18px]')}>
          {bandDescriptor(band)}
        </p>
        <p className={BODY}>{nextStep(nextRow)}</p>
      </div>
    </div>
  );
}

const signed = (change) => {
  if (Math.abs(change) < 0.05) return 'Same';
  return `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)}`;
};

function bandReadings({ history, historyLoading, testResults, nextRow }) {
  if (historyLoading) return [{ label: 'Last test' }, { label: 'Change' }, { label: 'Best' }];
  if (history) {
    const improved = history.change > 0.05;
    return [
      { label: 'Last test', value: oneDecimal(history.previous) },
      {
        label: 'Change',
        value: signed(history.change),
        tone: improved ? OUTCOME.correct.ink : null,
      },
      { label: `Best of last ${history.count}`, value: oneDecimal(history.best) },
    ];
  }
  return [
    { label: 'Correct', value: `${testResults.percentage ?? 0}%` },
    { label: 'Next band', value: nextRow ? oneDecimal(nextRow.band) : '—' },
    { label: 'To go', value: nextRow ? `+${nextRow.more}` : '—' },
  ];
}

export function BandCard({ testResults, ladder, history, historyLoading, order }) {
  const nextRow = ladder[0];
  const readings = bandReadings({ history, historyLoading, testResults, nextRow });
  return (
    <ResultCard title="Your band" order={order} className="justify-between gap-2">
      <BandGauge band={Number(testResults.bandScore) || 0} nextRow={nextRow} />
      <dl className={cn(RULE, 'grid grid-cols-3 border-t pt-2.5 text-center')}>
        {readings.map(({ label, value, tone }, index) => (
          <div key={label} className={cn('flex flex-col-reverse', index === 1 && 'border-x', RULE)}>
            <dt className={BODY}>{label}</dt>
            <dd className={cn(NUM, tone || STRONG, 'text-[17px] font-extrabold leading-[22px]')}>
              {value ?? (
                <span className="inline-block h-3.5 w-9 animate-pulse rounded bg-[rgb(var(--rc-track))]" />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </ResultCard>
  );
}

export function AnswersCard({ testResults, testType, stats, order }) {
  const facts = deriveAnswerFacts(stats, resolveTimeSpent(testResults), testType);
  const rows = [
    ['Answered', `${facts.answered} of ${facts.total}`],
    facts.accuracyWhenAnswered !== null && [
      'Right when answered',
      `${facts.accuracyWhenAnswered}%`,
    ],
    ['Time spent', formatClock(facts.seconds) || 'Not recorded'],
    facts.averageSeconds && ['Average per question', formatClock(facts.averageSeconds)],
  ].filter(Boolean);

  return (
    <ResultCard
      title={`Your ${stats.total} answers`}
      order={order}
      className="justify-between gap-3"
    >
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-3">
          {OUTCOME_ORDER.map((status) => (
            <div key={status}>
              <p className={cn(NUM, OUTCOME[status].ink, 'text-[32px] font-extrabold leading-9')}>
                {stats[status]}
              </p>
              <p className={cn(BODY, 'flex items-center gap-1.5')}>
                <Swatch status={status} />
                {OUTCOME[status].label}
              </p>
            </div>
          ))}
        </div>
        <div className="flex h-3.5 gap-[3px]" aria-hidden="true">
          {OUTCOME_ORDER.filter((status) => stats[status] > 0).map((status, index) => (
            <span
              key={status}
              className={cn('rc-grow-x min-w-[5px] rounded', OUTCOME[status].fill)}
              style={{ flex: `${stats[status]} 1 0`, ...delay(250 + index * 80) }}
            />
          ))}
        </div>
      </div>
      <dl>
        {rows.map(([label, value]) => (
          <div
            key={label}
            className={cn(RULE, 'flex h-8 items-center justify-between gap-3 border-t')}
          >
            <dt className="text-[13px] text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className={cn(NUM, STRONG, 'text-sm font-extrabold')}>{value}</dd>
          </div>
        ))}
      </dl>
    </ResultCard>
  );
}

function LadderRow({ row, correct, index }) {
  return (
    <li
      className={cn(
        '-mx-2.5 flex h-8 items-center gap-3 rounded-[9px] px-2.5',
        index === 0 && 'bg-[rgb(var(--rc-accent)/0.1)]'
      )}
    >
      <span className={cn(NUM, STRONG, 'w-8 text-base font-extrabold')}>
        {oneDecimal(row.band)}
      </span>
      <span className="h-2 flex-1 overflow-hidden rounded bg-[rgb(var(--rc-track))]">
        <span
          className={cn(
            'rc-grow-x block h-full rounded bg-[rgb(var(--rc-accent))]',
            index > 0 && 'opacity-55'
          )}
          style={{ width: `${(correct / row.need) * 100}%`, ...delay(350 + index * 90) }}
        />
      </span>
      {row.isTarget && <span className={cn(ACCENT_INK, 'text-[11px] font-bold')}>Target</span>}
      <span className={cn(NUM, BODY, 'w-11 text-right')}>
        {correct}/{row.need}
      </span>
      <span className={cn(NUM, ACCENT_INK, 'w-9 text-right text-[15px] font-extrabold')}>
        +{row.more}
      </span>
    </li>
  );
}

export function BandNeedsCard({
  testResults,
  testType,
  sessionId,
  ladder,
  weakest,
  onReview,
  order,
  className,
}) {
  return (
    <ResultCard
      title="What each band needs"
      order={order}
      className={cn('justify-between gap-2', className)}
      aside={
        <span className={BODY}>
          <b className={cn(NUM, STRONG)}>{testResults.correctAnswers}</b> correct now
        </span>
      }
    >
      {ladder.length ? (
        <ol className="space-y-0.5">
          {ladder.map((row, index) => (
            <LadderRow
              key={row.band}
              row={row}
              index={index}
              correct={testResults.correctAnswers}
            />
          ))}
        </ol>
      ) : (
        <p className={cn(STRONG, 'py-6 text-center text-[15px] font-extrabold')}>
          You reached the top band.
        </p>
      )}
      {weakest && (
        <>
          <div className={cn(RULE, 'border-t pt-2.5')}>
            <div className="flex justify-between gap-3">
              <p className={BODY}>Best place to start</p>
              <p className={BODY}>
                <b className={cn(NUM, OUTCOME.wrong.ink)}>{weakest.lost}</b> mark
                {weakest.lost === 1 ? '' : 's'} lost here
              </p>
            </div>
            <p className={cn(STRONG, 'text-[15px] font-extrabold leading-[21px]')}>
              {weakest.label}
            </p>
            <p className={BODY}>
              {IMPROVEMENT_TIPS[weakest.type] ||
                'Review the passage evidence behind each missed answer.'}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button type="button" onClick={onReview} className={cn(PRIMARY_BUTTON, 'flex-1')}>
              Review these questions
            </button>
            <PracticeSkillLink module={testType} skill={weakest.type} sourceId={sessionId} tall />
          </div>
        </>
      )}
    </ResultCard>
  );
}
