import ObjectiveUpgradeLink from '../shared/components/ObjectiveUpgradeLink';
import React from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  HelpCircle,
  ArrowRight,
  Play,
  CheckCircle2,
  Users,
  Lock,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { withLearningActivity } from '@/features/testing/shared/activityContext';
import { Bar, MICRO, MUTED, NUM, Pill, TILE } from '@/features/dashboard/components/primitives';
import {
  LimitReachedButton,
  RetakeLink,
} from '@/features/testing/shared/components/ObjectiveQuotaControls';
import { useQuotaLock } from '@/features/testing/shared/quota/useObjectiveTestQuota';
import TakeWithFriend from '@/features/testing/paired/TakeWithFriend';
import {
  ROW_ICON_BTN,
  ROW_RESULTS_BTN,
  ROW_RESUME_BTN,
  ROW_START_BTN,
  RowIconSpacer,
} from '@/features/testing/shared/testCard/BookCardParts';

// ---------------------------------------------------------------------------
// Grid Sub-components
// ---------------------------------------------------------------------------

export function TestCardStatusBadge({ isLocked, isResuming, isCompleted, test }) {
  if (isLocked) {
    return (
      <Pill tone="warn">
        <Lock className="h-3 w-3" /> {test?.access_tier === 'premium' ? 'Premium' : 'Pro'}
      </Pill>
    );
  }
  if (isResuming) {
    return (
      <Pill tone="accent">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#5a63df]/60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#5a63df]" />
        </span>
        In Progress
      </Pill>
    );
  }
  if (isCompleted) {
    return (
      <Pill tone="ok">
        <CheckCircle2 className="h-3 w-3" /> Completed
      </Pill>
    );
  }
  if (test?.free_starter) return <Pill tone="accent">Free Starter</Pill>;
  return <Pill tone="neutral">New Test</Pill>;
}

export function TestCardMetaBar({
  duration,
  questionCount,
  takenCount,
  isResuming,
  isCompleted,
  completedSession,
  progress,
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className={cn(TILE, 'flex items-center gap-1.5 px-2.5 py-1')}>
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          <span className={cn(MICRO, 'text-slate-600 dark:text-slate-300')}>{duration} min</span>
        </div>
        <div className={cn(TILE, 'flex items-center gap-1.5 px-2.5 py-1')}>
          <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
          <span className={cn(MICRO, 'text-slate-600 dark:text-slate-300')}>
            {questionCount} Qs
          </span>
        </div>
        {takenCount > 0 && (
          <div className={cn(TILE, 'flex items-center gap-1.5 px-2.5 py-1')}>
            <Users className="h-3.5 w-3.5 text-slate-400" />
            <span className={cn(MICRO, 'text-slate-600 dark:text-slate-300')}>
              {takenCount} Taken
            </span>
          </div>
        )}
      </div>

      {isResuming && (
        <div className="space-y-1.5 border-t border-[#eceafa] pt-2.5 dark:border-white/[0.07]">
          <div className="flex items-center justify-between">
            <span className={cn(MICRO, MUTED)}>Completion</span>
            <span className={cn(NUM, 'text-xs font-bold text-[#5a63df] dark:text-[#a9afff]')}>
              {progress}%
            </span>
          </div>
          <Bar value={progress} />
        </div>
      )}

      {!isResuming && isCompleted && completedSession?.score !== undefined && (
        <div className="border-t border-[#eceafa] pt-2.5 dark:border-white/[0.07]">
          <div className="flex items-center justify-between">
            <span className={cn(MICRO, MUTED)}>Your score</span>
            <div className="flex items-baseline gap-1.5">
              <span className={cn(NUM, 'text-xl font-extrabold text-slate-900 dark:text-slate-50')}>
                {typeof completedSession.score === 'number'
                  ? completedSession.score.toFixed(1)
                  : completedSession.score}
              </span>
              <span className={cn(MICRO, MUTED)}>/ 9.0</span>
            </div>
          </div>
          {completedSession.paired_room_id && (
            <div className="mt-2 flex items-center gap-1.5">
              <Pill tone="accent">
                <Users className="h-3 w-3" /> Paired session
              </Pill>
              <span className={cn(MICRO, MUTED)}>Comparison ready</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const PRIMARY_BTN =
  'inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all duration-200 ease-smooth-out active:scale-[0.98] cursor-pointer';
const OUTLINE_ICON_BTN = cn(
  TILE,
  'flex h-9 w-9 shrink-0 items-center justify-center text-slate-500 transition-all duration-200 hover:border-[#5a63df]/30 hover:text-[#5a63df] active:scale-[0.98] dark:text-slate-400 dark:hover:border-[#5a63df]/40 dark:hover:text-[#a9afff] cursor-pointer'
);

export function TestCardActions({
  isLocked,
  startLocked,
  isResuming,
  isCompleted,
  test,
  session,
  completedSession,
}) {
  const quotaLock = useQuotaLock('listening');
  if (isLocked) {
    return <ObjectiveUpgradeLink test={test} />;
  }
  if (isResuming) {
    return (
      <div className="flex gap-2">
        <Link to={`/listening-test/${session.id}`} className="flex-1">
          <button
            type="button"
            className={cn(PRIMARY_BTN, 'w-full bg-[#5a63df] text-white hover:bg-[#484FB2]')}
          >
            Resume Test <Play className="h-3.5 w-3.5 fill-current" />
          </button>
        </Link>
        <TakeWithFriend test={test} type="listening" isLocked={startLocked} iconOnly />
        <RetakeLink
          test={test}
          path="/listening-test"
          quotaLock={quotaLock}
          startLocked={startLocked}
          buttonClass={OUTLINE_ICON_BTN}
          iconClass="h-4 w-4"
        />
      </div>
    );
  }
  if (isCompleted) {
    const pairedRoomId = completedSession?.paired_room_id;
    const resultsPath = pairedRoomId
      ? `/listening-test/${completedSession.id}?room=${pairedRoomId}`
      : `/listening-test/${completedSession.id}?view-results=true`;
    return (
      <div className="flex gap-2">
        <Link to={resultsPath} className="flex-1">
          <button
            type="button"
            className={cn(
              TILE,
              'flex h-9 w-full items-center justify-center gap-1.5 text-xs font-bold text-slate-700 transition-all duration-200 ease-smooth-out hover:-translate-y-0.5 hover:border-[#5a63df]/30 hover:text-[#5a63df] hover:shadow-xs active:scale-[0.98] dark:text-slate-200 dark:hover:border-white/12 cursor-pointer'
            )}
          >
            {pairedRoomId ? 'Compare Results' : 'View Results'}{' '}
            {pairedRoomId ? <Users className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
          </button>
        </Link>
        <TakeWithFriend test={test} type="listening" isLocked={startLocked} iconOnly />
        <RetakeLink
          test={test}
          path="/listening-test"
          quotaLock={quotaLock}
          startLocked={startLocked}
          buttonClass={OUTLINE_ICON_BTN}
          iconClass="h-4 w-4"
        />
      </div>
    );
  }
  if (quotaLock.locked) {
    return (
      <div className="flex gap-2">
        <LimitReachedButton
          test={test}
          quotaLock={quotaLock}
          className={cn(PRIMARY_BTN, 'w-full')}
        />
        <TakeWithFriend test={test} type="listening" isLocked={startLocked} iconOnly />
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <Link to={withLearningActivity(`/listening-test?test-id=${test.id}`)} className="flex-1">
        <button
          type="button"
          className={cn(PRIMARY_BTN, 'w-full bg-[#5a63df] text-white hover:bg-[#484FB2]')}
        >
          Start Practice <ChevronRight className="h-4 w-4" />
        </button>
      </Link>
      <TakeWithFriend test={test} type="listening" isLocked={startLocked} iconOnly />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grouped Volume Card Sub-components
// ---------------------------------------------------------------------------

export function TestRowAction({
  isLocked,
  startLocked,
  isResuming,
  isCompleted,
  testSession,
  test,
}) {
  const quotaLock = useQuotaLock('listening');
  if (isLocked) {
    return <ObjectiveUpgradeLink test={test} compact />;
  }
  if (isResuming) {
    return (
      <>
        <Link to={`/listening-test/${testSession.id}`}>
          <button type="button" className={ROW_RESUME_BTN}>
            Resume <Play className="h-3 w-3 fill-current" />
          </button>
        </Link>
        <RetakeLink
          test={test}
          path="/listening-test"
          quotaLock={quotaLock}
          startLocked={startLocked}
          buttonClass={ROW_ICON_BTN}
          iconClass="h-3 w-3"
        />
      </>
    );
  }
  if (isCompleted) {
    return (
      <>
        <Link to={`/listening-test/${testSession.id}?view-results=true`}>
          <button type="button" className={ROW_RESULTS_BTN}>
            Results <ArrowRight className="h-3 w-3" />
          </button>
        </Link>
        <RetakeLink
          test={test}
          path="/listening-test"
          quotaLock={quotaLock}
          startLocked={startLocked}
          buttonClass={ROW_ICON_BTN}
          iconClass="h-3 w-3"
        />
      </>
    );
  }
  if (quotaLock.locked) {
    return (
      <>
        <LimitReachedButton compact test={test} quotaLock={quotaLock} className={ROW_START_BTN} />
        <RowIconSpacer />
      </>
    );
  }
  return (
    <>
      <Link to={withLearningActivity(`/listening-test?test-id=${test.id}`)}>
        <button type="button" className={ROW_START_BTN}>
          Start <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </Link>
      <RowIconSpacer />
    </>
  );
}
