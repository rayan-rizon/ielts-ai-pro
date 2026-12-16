import React from 'react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import PracticeSkillLink from '@/features/skill-lab/components/PracticeSkillLink';
import { ResultCard } from './cardParts';
import { BODY, FOCUS, PRIMARY_BUTTON, QUIET_BUTTON, RULE, STRONG, delay } from './cardStyles';

function DayButton({ item, selected, onSelect }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Day ${item.day}, ${item.title}, ${item.minutes} minutes`}
      onClick={() => onSelect(item.day)}
      className={cn(
        FOCUS,
        'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[10px] px-1 py-2 transition-colors duration-150',
        selected ? 'bg-[rgb(var(--rc-accent)/0.14)]' : 'hover:bg-[#f4f3fb] dark:hover:bg-white/5'
      )}
    >
      <span className="flex h-10 items-end">
        <span
          className={cn(
            'rc-grow-y w-5 rounded-md transition-colors duration-150',
            selected ? 'bg-[rgb(var(--rc-accent))]' : 'bg-[rgb(var(--rc-accent)/0.34)]'
          )}
          style={{ height: `${item.minutes * 1.3}px`, ...delay(550 + item.day * 45) }}
        />
      </span>
      <span className={cn(NUM, STRONG, 'text-xs font-extrabold')}>{item.minutes}m</span>
      <span className={cn(BODY, 'text-[11px]')}>
        <span className="sm:hidden">D{item.day}</span>
        <span className="hidden sm:inline">Day {item.day}</span>
      </span>
    </button>
  );
}

/** Only days that lead somewhere get a button: the review, and skill practice. */
function DayAction({ item, analysis, testType, sessionId, onReview }) {
  const opensReview = item.kind === 'review' && item.day === 1;
  if (opensReview && analysis.mistakeQueue.length) {
    return (
      <button
        type="button"
        onClick={() => onReview(analysis.mistakeQueue[0])}
        className={PRIMARY_BUTTON}
      >
        Start review
      </button>
    );
  }
  const type = analysis.typeLosses.find((entry) => entry.label === item.skill)?.type;
  if (item.kind !== 'practice' || !type) return null;
  return <PracticeSkillLink module={testType} skill={type} sourceId={sessionId} />;
}

function SaveButton({ canSave, saving, saved, onSave, onViewPlan }) {
  if (saved) {
    return (
      <button type="button" onClick={onViewPlan} className={cn(QUIET_BUTTON, 'sm:-my-1 sm:h-8')}>
        View saved plan
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onSave}
      disabled={!canSave || saving}
      className={cn(QUIET_BUTTON, 'sm:-my-1 sm:h-8')}
    >
      {saving ? 'Saving…' : 'Save plan'}
    </button>
  );
}

export function WeekPlanCard({
  analysis,
  testType,
  sessionId,
  saving,
  saved,
  onSave,
  onViewPlan,
  onReview,
  order,
  className,
}) {
  const [day, setDay] = React.useState(1);
  const item = analysis.plan[day - 1];
  const minutes = analysis.plan.reduce((sum, entry) => sum + entry.minutes, 0);
  return (
    <ResultCard
      title="Your 7-day plan"
      order={order}
      className={cn('gap-2', className)}
      aside={
        <div className="flex items-center gap-3">
          <span className={cn(BODY, 'hidden sm:inline')}>
            <span className={NUM}>{minutes}</span> minutes in all
          </span>
          <SaveButton
            canSave={Boolean(sessionId)}
            saving={saving}
            saved={saved}
            onSave={onSave}
            onViewPlan={onViewPlan}
          />
        </div>
      }
    >
      <div className="grid flex-1 items-center gap-3 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] sm:gap-5">
        <div className="flex gap-1">
          {analysis.plan.map((entry) => (
            <DayButton
              key={entry.day}
              item={entry}
              selected={entry.day === day}
              onSelect={setDay}
            />
          ))}
        </div>
        <div
          className={cn(
            RULE,
            'flex sm:min-h-[88px] min-h-[104px] flex-col items-start gap-2 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0'
          )}
        >
          <div>
            <p className={cn(STRONG, 'text-sm font-extrabold leading-[19px]')}>{item.title}</p>
            <p className={BODY}>{item.skill}</p>
          </div>
          <DayAction
            item={item}
            analysis={analysis}
            testType={testType}
            sessionId={sessionId}
            onReview={onReview}
          />
        </div>
      </div>
      {!sessionId && (
        <p className={BODY}>This older result can show the plan, but it cannot be saved.</p>
      )}
    </ResultCard>
  );
}
