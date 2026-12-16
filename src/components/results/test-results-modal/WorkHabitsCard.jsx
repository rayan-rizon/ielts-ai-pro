import React from 'react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { ResultCard } from './cardParts';
import { BODY, OUTCOME, RULE, STRONG, delay } from './cardStyles';
import { confidenceReading, deriveBehaviour } from './resultInsights';
import { STATUS } from './resultStats';

const TONE = { ok: '--rc-ok', warn: '--rc-skip', fault: '--rc-bad' };

/** A reading as a ring, with the figure inside and what it means beside it. */
function RingReading({ share, figure, tone, title, text }) {
  return (
    <div className="flex items-center gap-3.5">
      <div className="relative h-[76px] w-[76px] shrink-0">
        <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx="38"
            cy="38"
            r="32"
            fill="none"
            stroke="rgb(var(--rc-track))"
            strokeWidth="8"
          />
          {share > 0 && (
            <circle
              className="rc-draw"
              cx="38"
              cy="38"
              r="32"
              fill="none"
              stroke={`rgb(var(${TONE[tone]}))`}
              strokeWidth="8"
              strokeLinecap="round"
              pathLength="1"
              style={{ '--rc-len': share, strokeDasharray: `${share} 1`, ...delay(400) }}
            />
          )}
        </svg>
        <span
          className={cn(
            NUM,
            STRONG,
            'absolute inset-0 flex items-center justify-center text-[22px] font-extrabold'
          )}
        >
          {figure}
        </span>
      </div>
      <div>
        <p className={cn(STRONG, 'text-[13px] font-bold leading-[18px]')}>{title}</p>
        <p className={BODY}>{text}</p>
      </div>
    </div>
  );
}

function Confidence({ value }) {
  const reading = confidenceReading(value);
  return (
    <RingReading
      share={value / 100}
      figure={value}
      tone={reading.tone}
      title="Answer confidence"
      text={reading.text.replace(' — ', ': ')}
    />
  );
}

const answeredTone = (share) => {
  if (share >= 0.9) return 'ok';
  return share >= 0.6 ? 'warn' : 'fault';
};

function Answered({ stats }) {
  const answered = stats.total - stats.skipped;
  const share = stats.total ? answered / stats.total : 0;
  return (
    <RingReading
      share={share}
      figure={answered}
      tone={answeredTone(share)}
      title="Questions answered"
      text={`${answered} of ${stats.total}.${stats.skipped ? ' A wrong guess costs nothing in IELTS.' : ''}`}
    />
  );
}

const NumberChips = ({ questions }) => (
  <div className="flex flex-wrap gap-1" aria-hidden="true">
    {questions.map((q, index) => (
      <span
        key={q.qNum}
        className={cn(
          NUM,
          OUTCOME[q.status].cell,
          'rc-pop flex h-7 min-w-6 max-w-10 flex-1 items-center justify-center rounded-md border text-[11px] font-bold'
        )}
        style={delay(450 + Math.min(index, 12) * 35)}
      >
        {q.qNum}
      </span>
    ))}
  </div>
);

const repeatText = (count) => {
  if (!count) return 'None was changed twice.';
  return `${count} ${count === 1 ? 'was' : 'were'} changed more than once.`;
};

function ChangedAnswers({ questions, behaviour }) {
  const changed = questions
    .filter((q) => q.changes > 0)
    .sort((a, b) => (a.status === STATUS.correct ? 0 : 1) - (b.status === STATUS.correct ? 0 : 1));
  if (!changed.length) return <p className={BODY}>You kept every first answer.</p>;
  const right = changed.filter((q) => q.status === STATUS.correct).length;
  const wrong = changed.length - right;
  return (
    <div className="space-y-1.5">
      <p className={cn(STRONG, 'text-[13px] font-bold')}>
        {`You changed ${changed.length} answer${changed.length === 1 ? '' : 's'}`}
      </p>
      <NumberChips questions={changed} />
      <p className={BODY}>
        {right > 0 && <b className={OUTCOME.correct.ink}>{`${right} ended right`}</b>}
        {right > 0 && wrong > 0 && ', '}
        {wrong > 0 && <b className={OUTCOME.wrong.ink}>{`${wrong} ended wrong`}</b>}
        {'. '}
        <span>{repeatText(behaviour.changedMoreThanOnce)}</span>
      </p>
    </div>
  );
}

const blankTitle = (count) => (count ? `You left ${count} blank` : 'You left nothing blank');

function BlankAnswers({ questions, stats, testType }) {
  const blank = questions.filter((q) => q.status === STATUS.skipped);
  return (
    <div className="space-y-1.5">
      {stats.isComplete ? (
        <p className={cn(STRONG, 'text-[13px] font-bold')}>{blankTitle(blank.length)}</p>
      ) : (
        <p className={BODY}>This result did not store which questions were blank.</p>
      )}
      {stats.isComplete && blank.length > 0 && <NumberChips questions={blank} />}
      {testType !== 'listening' && (
        <p className={BODY}>Answer changes were not recorded for this attempt.</p>
      )}
    </div>
  );
}

const Fact = ({ value, children }) => (
  <p className={BODY}>
    <b className={cn(NUM, STRONG, 'mr-1 text-base font-extrabold')}>{value}</b>
    {children}
  </p>
);

const HeldBack = ({ stats }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[10px] bg-[#f4f3fb] px-4 py-8 text-center dark:bg-white/[0.04]">
    <p className={cn(STRONG, 'text-sm font-extrabold')}>Too few answers to read your habits</p>
    <p className={cn(BODY, 'max-w-[34ch]')}>
      You answered {stats.correct + stats.wrong} of {stats.total}. Answer more next time and your
      habits show here.
    </p>
  </div>
);

/** Confidence needs the answer changes; without them, what was answered is all there is. */
function Readings({ questions, behaviour, stats, testType }) {
  const hasChanges = testType !== 'listening' && behaviour.hasChangeData;
  const hasConfidence = hasChanges && behaviour.confidence !== null;
  return (
    <>
      {hasConfidence && <Confidence value={behaviour.confidence} />}
      {!hasConfidence && stats.isComplete && <Answered stats={stats} />}
      <div className={cn(RULE, 'border-t pt-2.5')}>
        {hasChanges ? (
          <ChangedAnswers questions={questions} behaviour={behaviour} />
        ) : (
          <BlankAnswers questions={questions} stats={stats} testType={testType} />
        )}
      </div>
      <div className={cn(RULE, 'grid grid-cols-2 gap-3 border-t pt-2.5')}>
        {behaviour.hasFlagData ? (
          <Fact value={behaviour.flaggedCount}>
            {`flagged${behaviour.flaggedCount ? `, ${behaviour.flaggedLost} lost` : ''}`}
          </Fact>
        ) : (
          <p className={BODY}>Flags were not recorded.</p>
        )}
        <Fact value={behaviour.nearMiss}>
          {behaviour.nearMiss === 1 ? 'spelling slip' : 'spelling slips'}
        </Fact>
      </div>
    </>
  );
}

export function WorkHabitsCard({
  testResults,
  errorBuckets,
  questions,
  stats,
  tooFew,
  testType,
  order,
}) {
  const behaviour = React.useMemo(
    () => deriveBehaviour(testResults, errorBuckets),
    [testResults, errorBuckets]
  );
  return (
    <ResultCard title="How you worked" order={order} className="justify-between gap-2.5">
      {tooFew ? (
        <HeldBack stats={stats} />
      ) : (
        <Readings questions={questions} behaviour={behaviour} stats={stats} testType={testType} />
      )}
    </ResultCard>
  );
}
