import React from 'react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { ResultCard, Swatch } from './cardParts';
import { BODY, OUTCOME, OUTCOME_ORDER, PRIMARY_BUTTON, STRONG, delay } from './cardStyles';
import { describePace, describeSectionLosses } from './resultOverview';
import { PASSAGE_BUDGET_SECONDS, deriveSectionFlow, formatClock } from './resultInsights';

const OVERRUN =
  'bg-[repeating-linear-gradient(135deg,rgb(var(--rc-skip))_0_5px,rgb(var(--rc-skip)/0.55)_5px_10px)]';

function overrunText(seconds) {
  if (seconds === 0) return 'On time';
  return `${formatClock(Math.abs(seconds))} ${seconds > 0 ? 'over' : 'under'}`;
}

/** Bar length is time. Anything past the 20-minute share is striped. */
function TimeBar({ seconds, over, start }) {
  return (
    <div className="rc-grow-x flex h-[22px] gap-0.5" style={delay(start)} aria-hidden="true">
      <span
        className="rounded-md bg-[rgb(var(--rc-accent)/0.75)]"
        style={{ flex: `${Math.min(seconds, PASSAGE_BUDGET_SECONDS)} 1 0` }}
      />
      {over > 0 && <span className={cn('rounded-md', OVERRUN)} style={{ flex: `${over} 1 0` }} />}
    </div>
  );
}

/** One pip per question, in paper order. */
function Outcomes({ section, questions, tall, start }) {
  return (
    <div
      className="flex gap-1"
      role="img"
      aria-label={`${section.shortLabel}: ${section.correct} of ${section.total} correct`}
    >
      {questions.map((q, i) => (
        <span
          key={q.qNum}
          title={`Question ${q.qNum}, ${OUTCOME[q.status].label.toLowerCase()}`}
          className={cn(
            'rc-pop max-w-7 flex-1 rounded',
            tall ? 'h-6 lg:h-8' : 'h-3.5',
            OUTCOME[q.status].fill
          )}
          style={delay(start + i * 16)}
        />
      ))}
    </div>
  );
}

function Section({ section, questions, showTime, share, index }) {
  const start = 150 + index * 200;
  const { seconds, overBudgetSeconds: over } = section;
  const timed = Boolean(showTime && seconds);
  return (
    <li
      className="min-w-0 space-y-1.5 lg:min-w-[190px] lg:flex-[var(--rc-share)_1_0%]"
      style={{ '--rc-share': share.desktop }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn(STRONG, 'text-[13px] font-bold')}>
          {section.shortLabel}
          {timed && <span className={cn(NUM, 'ml-2 font-extrabold')}>{formatClock(seconds)}</span>}
        </span>
        <span className={cn(BODY, 'font-bold', showTime && over > 0 && OUTCOME.skipped.ink)}>
          {timed ? overrunText(over) : `${section.lost} lost`}
        </span>
      </div>
      {timed && (
        <div className="w-[var(--rc-width)] lg:w-full" style={{ '--rc-width': share.mobile }}>
          <TimeBar seconds={seconds} over={over} start={start} />
        </div>
      )}
      {questions.length > 0 && (
        <Outcomes section={section} questions={questions} tall={!timed} start={start + 120} />
      )}
    </li>
  );
}

function shares(sections, showTime) {
  const longest = Math.max(1, ...sections.map((section) => section.seconds || 0));
  return sections.map(({ seconds }) => ({
    desktop: showTime && seconds ? seconds : showTime ? longest / 3 : 1,
    mobile: `${Math.max(8, ((seconds || 0) / longest) * 100)}%`,
  }));
}

function summary({ flow, testType, showTime }) {
  if (testType === 'listening') return describeSectionLosses(flow.sections, testType);
  if (!flow.hasTiming) return 'Time per passage was not recorded for this attempt.';
  return showTime ? describePace(flow) : null;
}

function TimingUpsell({ onUpgrade }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-[rgb(var(--rc-accent)/0.08)] p-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className={cn(STRONG, 'text-[13px] font-extrabold')}>See where the clock went</p>
        <p className={BODY}>Time on each passage against its 20-minute share, with Pro.</p>
      </div>
      <button type="button" onClick={onUpgrade} className={PRIMARY_BUTTON}>
        See upgrade
      </button>
    </div>
  );
}

/** The squares are questions, in paper order. */
const Legend = ({ showTime }) => (
  <div className={cn(BODY, 'flex flex-wrap gap-x-3.5 gap-y-1')}>
    {OUTCOME_ORDER.map((status) => (
      <span key={status} className="flex items-center gap-1.5">
        <Swatch status={status} />
        {OUTCOME[status].label}
      </span>
    ))}
    {showTime && (
      <span className="flex items-center gap-1.5">
        <span className={cn('h-2 w-4 rounded-[3px]', OVERRUN)} aria-hidden="true" />
        Past 20 minutes
      </span>
    )}
  </div>
);

export function PaperTimeline({ testResults, testType, groups, isPremium, onUpgrade, order }) {
  const flow = React.useMemo(
    () => deriveSectionFlow(testResults, testType),
    [testResults, testType]
  );
  const showTime = isPremium && flow.hasTiming;
  const share = shares(flow.sections, showTime);
  const text = summary({ flow, testType, showTime });
  if (!flow.sections.length) return null;

  return (
    <ResultCard
      title="How the paper unfolded"
      order={order}
      className="gap-3"
      aside={<Legend showTime={showTime} />}
    >
      {text && <p className={cn(BODY, '-mt-2')}>{text}</p>}
      <ol className="flex flex-col gap-4 lg:flex-row">
        {flow.sections.map((section, index) => (
          <Section
            key={section.index}
            section={section}
            index={index}
            share={share[index]}
            showTime={showTime}
            questions={groups.length === flow.sections.length ? groups[index].questions : []}
          />
        ))}
      </ol>
      {!isPremium && flow.hasTiming && <TimingUpsell onUpgrade={onUpgrade} />}
    </ResultCard>
  );
}
