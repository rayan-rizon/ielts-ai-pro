import React from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  ArrowRight,
  Play,
  RotateCcw,
  CheckCircle2,
  CircleDashed,
  PenLine,
  Users,
  Target,
  Lock,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import ObjectiveUpgradeLink from '../shared/components/ObjectiveUpgradeLink';
import { withLearningActivity } from '@/features/testing/shared/activityContext';
import { writingTaskProgress } from './openWritingTask';
import { Bar, MICRO, MUTED, NUM, Pill, TILE } from '@/features/dashboard/components/primitives';

export function WritingStatusBadge({ test, isLocked, isResuming, isCompleted, taskProgress }) {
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
  if (taskProgress) {
    return (
      <Pill tone="accent">
        <CircleDashed className="h-3 w-3" /> 1 of 2 tasks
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
  return <Pill tone="neutral">New Task</Pill>;
}

/** Which half of a one-task attempt is still missing. */
function MissingTaskLine({ taskProgress }) {
  if (!taskProgress) return null;
  const { missing, canWrite } = taskProgress;
  return (
    <p className={cn('mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold', MUTED)}>
      <CircleDashed className="h-3 w-3" aria-hidden="true" />
      {canWrite ? `${missing} not written yet` : `${missing} was not written`}
    </p>
  );
}

function MetaTakenPill({ takenCount }) {
  if (takenCount <= 0) return null;
  return (
    <div className={cn(TILE, 'flex items-center gap-1.5 px-2.5 py-1')}>
      <Users className="h-3.5 w-3.5 text-slate-400" />
      <span className={cn(MICRO, 'text-slate-600 dark:text-slate-300')}>{takenCount} Taken</span>
    </div>
  );
}

export function WritingMetaBar({
  duration,
  wordLimit,
  takenCount,
  isResuming,
  isCompleted,
  displayScore,
  progress,
  taskProgress,
}) {
  const displayDuration = duration || 60;
  const displayWordLimit = wordLimit || 400;
  const hasScore = isCompleted && !isResuming && displayScore != null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className={cn(TILE, 'flex items-center gap-1.5 px-2.5 py-1')}>
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          <span className={cn(MICRO, 'text-slate-600 dark:text-slate-300')}>
            {displayDuration} min
          </span>
        </div>
        <div className={cn(TILE, 'flex items-center gap-1.5 px-2.5 py-1')}>
          <Target className="h-3.5 w-3.5 text-slate-400" />
          <span className={cn(MICRO, 'text-slate-600 dark:text-slate-300')}>
            {displayWordLimit} Words
          </span>
        </div>
        <MetaTakenPill takenCount={takenCount} />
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

      {hasScore && (
        <div className="border-t border-[#eceafa] pt-2.5 dark:border-white/[0.07]">
          <div className="flex items-center justify-between">
            <span className={cn(MICRO, MUTED)}>
              {taskProgress ? `${taskProgress.done} score` : 'Your score'}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className={cn(NUM, 'text-xl font-extrabold text-slate-900 dark:text-slate-50')}>
                {typeof displayScore === 'number' ? displayScore.toFixed(1) : displayScore}
              </span>
              <span className={cn(MICRO, MUTED)}>/ 9.0</span>
            </div>
          </div>
          <MissingTaskLine taskProgress={taskProgress} />
        </div>
      )}
    </div>
  );
}

const PRIMARY_BTN =
  'inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer';
const OUTLINE_ICON_BTN = cn(
  TILE,
  'group flex h-9 w-9 shrink-0 items-center justify-center text-slate-500 transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#5a63df]/35 hover:text-[#5a63df] active:scale-[0.97] dark:text-slate-400 dark:hover:border-[#5a63df]/40 dark:hover:text-[#a9afff] cursor-pointer'
);

function WritingAllowanceActions({ test, compact = false }) {
  return (
    <div className={compact ? 'flex items-center gap-1.5' : 'grid gap-2'}>
      <ObjectiveUpgradeLink test={test} compact={compact} />
      <Link
        to={withLearningActivity(`/writing-task?taskId=${test.id}&new_attempt=true`)}
        className={cn(ROW_DRAFT_LINK, compact ? 'px-1.5' : 'justify-center')}
      >
        {compact ? 'Draft' : 'Write a draft'}
      </Link>
    </div>
  );
}

const writeTaskPath = (sessionId, task) =>
  `/writing-task?sessionId=${sessionId}&writingTask=${encodeURIComponent(task)}`;

/** Opens the unwritten task inside the same attempt. */
function WriteMissingTask({ sessionId, task, compact }) {
  return (
    <Link
      to={writeTaskPath(sessionId, task)}
      aria-label={`Write ${task}`}
      title={`Write ${task}`}
      className={cn(
        compact ? ROW_ICON_BTN : cn(PRIMARY_BTN, 'bg-[#5a63df] text-white hover:bg-[#484FB2]')
      )}
    >
      <PenLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {!compact && <span className="truncate">{`Write ${task}`}</span>}
    </Link>
  );
}

const ROW_DRAFT_LINK =
  'flex h-8 items-center text-xs font-bold text-slate-600 hover:text-[#5a63df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] rounded-md dark:text-slate-300';

export function WritingActions({ session, completedSessionId, ...props }) {
  return (
    <WritingButtons {...props} sessionId={props.isResuming ? session?.id : completedSessionId} />
  );
}

// ---------------------------------------------------------------------------
// Grouped Volume Card Sub-components
// ---------------------------------------------------------------------------

export function BookProgressBadge({ tests, sessions }) {
  let completed = 0;
  let inProgress = 0;

  tests.forEach((t) => {
    const s = sessions.find((session) => session.passage_id === t.id);
    if (s) {
      if (s.is_completed && !writingTaskProgress(s)) {
        completed++;
      } else {
        inProgress++;
      }
    }
  });

  if (completed === tests.length) {
    return (
      <Pill tone="ok">
        <CheckCircle2 className="h-3 w-3" /> All Done
      </Pill>
    );
  }

  if (completed > 0 || inProgress > 0) {
    return (
      <Pill tone="accent">
        {completed}/{tests.length} Completed
      </Pill>
    );
  }

  return <Pill tone="neutral">0/{tests.length} Completed</Pill>;
}

export function TestRowBadge({
  isLocked,
  isCompleted,
  isResuming,
  score,
  feedbackReady = true,
  taskProgress,
}) {
  if (isLocked) {
    return <Lock className="h-3.5 w-3.5 shrink-0 text-amber-500" />;
  }
  if (taskProgress) {
    return (
      <span
        className="shrink-0 rounded bg-[#5a63df]/8 px-1.5 py-0.5 text-[10px] font-black text-[#5a63df] dark:text-[#a9afff]"
        title={`${taskProgress.done} reviewed, ${taskProgress.missing} not written`}
      >
        1/2 tasks
      </span>
    );
  }
  if (isCompleted) {
    return (
      <span
        className={cn(
          NUM,
          'shrink-0 rounded bg-[rgb(var(--signal-ok)/0.08)] px-1.5 py-0.5 text-[10px] font-black text-[rgb(var(--signal-ok))]'
        )}
      >
        {feedbackReady && score != null
          ? `Band ${typeof score === 'number' ? score.toFixed(1) : score}`
          : 'Submitted'}
      </span>
    );
  }
  if (isResuming) {
    return (
      <span className="shrink-0 rounded bg-[#5a63df]/8 px-1.5 py-0.5 text-[10px] font-black text-[#5a63df] dark:text-[#a9afff]">
        In Progress
      </span>
    );
  }
  return (
    <span
      className={cn(MICRO, MUTED, 'shrink-0 rounded bg-slate-100 px-1.5 py-0.5 dark:bg-white/5')}
    >
      New
    </span>
  );
}

const ROW_PRIMARY_BTN =
  'flex h-8 w-[92px] shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-all duration-200 ease-smooth-out active:scale-95 cursor-pointer';
const ROW_ICON_BTN = cn(
  TILE,
  'flex h-8 w-8 shrink-0 items-center justify-center text-slate-500 transition-all duration-200 hover:text-[#5a63df] hover:border-[#5a63df]/35 active:scale-[0.98] dark:text-slate-400 dark:hover:text-[#a9afff] cursor-pointer'
);

function StartWritingAction({ test, compact }) {
  if (test.upgradeForAllowance) return <WritingAllowanceActions test={test} compact={compact} />;
  return (
    <Link
      to={withLearningActivity(`/writing-task?taskId=${test.id}&new_attempt=true`)}
      className="block"
    >
      <button
        type="button"
        className={cn(
          compact ? ROW_PRIMARY_BTN : cn(PRIMARY_BTN, 'w-full'),
          'bg-[#5a63df] text-white hover:bg-[#484FB2]'
        )}
      >
        {compact ? 'Start' : 'Start Writing'} <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </Link>
  );
}

function savedWritingLabel(isResuming, feedbackReady, compact, short = false) {
  if (isResuming) return compact || short ? 'Resume' : 'Resume Task';
  if (feedbackReady) return compact ? 'Results' : short ? 'Feedback' : 'View Feedback';
  return compact || short ? 'Analyze' : 'Analyze Response';
}

/** Adds "Write Task N" to a card's buttons while that task is still open. */
function WithMissingTask({ taskProgress, sessionId, compact, children }) {
  if (!taskProgress?.canWrite) return children;
  const button = (
    <WriteMissingTask sessionId={sessionId} task={taskProgress.missing} compact={compact} />
  );
  return (
    <div className="flex items-center gap-1.5">
      {button}
      {children}
    </div>
  );
}

function SavedWritingActions(props) {
  const { test, sessionId, isResuming, feedbackReady, compact, taskProgress } = props;
  const hasMissingTask = Boolean(taskProgress?.canWrite);
  const label = savedWritingLabel(isResuming, feedbackReady, compact, hasMissingTask);
  const actionClass = cn(
    compact ? ROW_PRIMARY_BTN : PRIMARY_BTN,
    isResuming
      ? 'bg-[#5a63df] text-white hover:bg-[#484FB2]'
      : cn(
          TILE,
          'group text-slate-700 hover:border-[#5a63df]/35 hover:text-[#12142b] dark:text-slate-200 dark:hover:text-white'
        )
  );
  const Icon = isResuming ? Play : ArrowRight;

  const row = (
    <div className={hasMissingTask && !compact ? 'contents' : 'flex items-center gap-1.5'}>
      <Link
        to={`/writing-task?sessionId=${sessionId}${isResuming ? '' : '&view=true'}`}
        aria-label={
          hasMissingTask && !compact
            ? savedWritingLabel(isResuming, feedbackReady, false)
            : undefined
        }
        className={hasMissingTask && !compact ? 'shrink-0' : 'min-w-0 flex-1'}
      >
        <button
          type="button"
          className={cn(actionClass, !compact && (hasMissingTask ? 'px-3' : 'w-full'))}
        >
          <span className="truncate">{label}</span>
          <Icon
            className={cn(
              'h-3.5 w-3.5 shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
              !isResuming && 'group-hover:translate-x-0.5'
            )}
          />
        </button>
      </Link>
      <Link to={withLearningActivity(`/writing-task?taskId=${test.id}&new_attempt=true`)}>
        <button
          type="button"
          className={compact ? ROW_ICON_BTN : OUTLINE_ICON_BTN}
          aria-label="Restart test"
          title="Restart test"
        >
          <RotateCcw className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-rotate-45" />
        </button>
      </Link>
    </div>
  );
  return <WithMissingTask {...props}>{row}</WithMissingTask>;
}

function WritingButtons({
  test,
  sessionId,
  isLocked,
  isResuming,
  isCompleted,
  feedbackReady = true,
  compact,
  taskProgress,
}) {
  if (isLocked) return <ObjectiveUpgradeLink test={test} compact={compact} />;
  if (isResuming || isCompleted) {
    return (
      <SavedWritingActions
        taskProgress={taskProgress}
        test={test}
        sessionId={sessionId}
        isResuming={isResuming}
        feedbackReady={feedbackReady}
        compact={compact}
      />
    );
  }
  return <StartWritingAction test={test} compact={compact} />;
}

export function TestRowAction({ testSession, ...props }) {
  return <WritingButtons {...props} sessionId={testSession?.id} compact />;
}
