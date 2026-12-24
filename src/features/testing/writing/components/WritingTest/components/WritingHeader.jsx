import React from 'react';
import { cn } from '@/lib/cn';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle,
  ArrowRight,
  RefreshCw,
  Sparkles,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWritingTestStore } from '@/features/testing/writing/store/useWritingTestStore';
import WritingTestClock from './WritingTestClock';
import { useOpenWritingTask, useTaskLocked } from '@/features/testing/writing/useOpenWritingTask';
import { writingHeaderAction } from '@/features/testing/writing/writingHeaderAction';
import { TAB_THEME } from '@/features/testing/writing/report/components/reportStyles';
import { Pill } from '@/features/dashboard/components/primitives';

import TestModeHeaderControl from '@/features/testing/shared/components/TestModeHeaderControl';
import {
  TEST_HEADER_BADGE,
  TEST_HEADER_BACK,
  TEST_HEADER_META,
  TEST_HEADER_SHELL,
} from '@/features/testing/shared/components/testHeaderStyles';

/** Each button state: the spoken name, then the wide and narrow labels. */
const ACTION_LOOKS = {
  view: {
    aria: 'View results',
    icon: CheckCircle,
    labels: [
      ['hidden md:inline', 'VIEW RESULTS'],
      ['md:hidden', 'RESULTS'],
    ],
  },
  analyze: {
    aria: 'Analyze response',
    icon: Sparkles,
    labels: [
      ['hidden sm:inline', 'ANALYZE RESPONSE'],
      ['sm:hidden', 'ANALYZE'],
    ],
  },
  next: {
    aria: 'Proceed to Next Task',
    icon: ArrowRight,
    trailing: true,
    labels: [
      ['hidden md:inline', 'NEXT TASK'],
      ['md:hidden', 'NEXT'],
    ],
  },
  submit: {
    aria: 'Submit test',
    icon: CheckCircle,
    labels: [
      ['hidden sm:inline', 'SUBMIT TEST'],
      ['sm:hidden', 'SUBMIT'],
    ],
  },
  redo: {
    aria: 'Redo analysis',
    icon: RefreshCw,
    labels: [
      ['hidden lg:inline', 'REDO ANALYSIS'],
      ['hidden sm:inline lg:hidden', 'Redo'],
      ['sm:hidden', 'Redo'],
    ],
  },
  feedback: {
    aria: 'Get AI feedback',
    icon: Sparkles,
    labels: [
      ['hidden lg:inline', 'GET AI FEEDBACK'],
      ['hidden sm:inline lg:hidden', 'AI Feedback'],
      ['sm:hidden', 'AI'],
    ],
  },
};
const ANALYZING_LOOK = {
  icon: Loader2,
  spin: true,
  labels: [
    ['hidden sm:inline', 'Analyzing...'],
    ['sm:hidden', '...'],
  ],
};

function HeaderActionLabel({ look }) {
  const icon = <look.icon className={cn('w-3.5 h-3.5', look.spin && 'animate-spin')} />;
  return (
    <>
      {!look.trailing && icon}
      {look.labels.map(([className, text]) => (
        <span key={className} className={className}>
          {text}
        </span>
      ))}
      {look.trailing && icon}
    </>
  );
}

/** The main button's state and what pressing it does. */
function useHeaderAction({
  testMode,
  handleGetFeedback,
  handleSwitchTask,
  onSubmit,
  onViewResults,
}) {
  const activeType = useWritingTestStore((state) => state.activeType);
  const compositeTasks = useWritingTestStore((state) => state.compositeTasks);
  const hasFeedback = useWritingTestStore((state) => Boolean(state.currentFeedback));
  const reviewed = useWritingTestStore((state) => state.session?.evaluation_status === 'complete');
  const locked = useTaskLocked();
  const openHere = useOpenWritingTask() === activeType;
  const action = writingHeaderAction({
    locked,
    hasFeedback,
    openHere,
    reviewed,
    activeType,
    hasTask2: Boolean(compositeTasks?.['Task 2']),
    testMode,
  });
  const handlers = {
    view: () => onViewResults?.(),
    next: () => handleSwitchTask('Task 2'),
    submit: () => onSubmit(),
  };
  return { look: ACTION_LOOKS[action], openHere, runAction: handlers[action] || handleGetFeedback };
}

const TaskButton = ({ type, active, onSwitch }) => (
  <button
    type="button"
    aria-label={type}
    aria-pressed={active}
    onClick={() => onSwitch(type)}
    className={cn(
      'relative z-10 inline-flex h-6.5 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold transition-colors duration-150 min-[400px]:h-7 min-[400px]:px-2.5 min-[400px]:text-xs md:px-3 lg:h-8 lg:px-3.5 lg:text-sm',
      active ? TAB_THEME.active : TAB_THEME.idle
    )}
    data-oid="yghl_mz"
  >
    {active && (
      <motion.div
        layoutId="activeTaskTab"
        className={cn('absolute inset-0 -z-10 rounded-full', TAB_THEME.indicator)}
        transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
        data-oid="y6gfvnb"
      />
    )}
    <span className="hidden md:inline">{type}</span>
    <span className="md:hidden">{type.replace('Task ', 'T')}</span>
  </button>
);

/** Task 1 and Task 2, with short names where there is little room. */
function TaskSwitch({ activeType, onSwitch }) {
  const compositeTasks = useWritingTestStore((state) => state.compositeTasks);
  const types = Object.keys(compositeTasks || {});
  if (types.length < 2) return null;
  return (
    <div
      className={cn('flex shrink-0 items-center gap-0.5 rounded-full p-0.5', TAB_THEME.track)}
      data-oid="edt:rn9"
    >
      {types.map((type) => (
        <TaskButton key={type} type={type} active={activeType === type} onSwitch={onSwitch} />
      ))}
    </div>
  );
}

const saveState = (isSaving, lastSaved) => (isSaving ? 'Saving' : lastSaved ? 'Saved' : 'Ready');

const SavingIcon = () => (
  <Loader2
    className="w-3 h-3 text-[#5661e9] dark:text-indigo-300 animate-spin"
    data-oid="grs.ci3"
  />
);

const SavedDot = ({ saved }) => (
  <div
    className={`w-1.5 h-1.5 rounded-full transition-colors ${saved ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-300 dark:bg-slate-600'}`}
    data-oid="tsk037e"
  />
);

/** Hidden below xl to leave room for the task switcher. */
function SaveStatus() {
  const isSaving = useWritingTestStore((state) => state.isSaving);
  const lastSaved = useWritingTestStore((state) => state.lastSaved);
  return (
    <div
      className="hidden xl:flex items-center gap-1.5 rounded-md border border-[#e4e2f0] bg-[#f4f3fb] px-2 py-1 text-[8px] font-bold uppercase tracking-[0.08em] dark:border-white/10 dark:bg-white/5.5"
      data-oid="2y1asde"
    >
      {isSaving ? <SavingIcon /> : <SavedDot saved={Boolean(lastSaved)} />}
      <span
        className="text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap"
        data-oid="koxcd6s"
      >
        {saveState(isSaving, lastSaved)}
      </span>
    </div>
  );
}

/** What a test in progress needs: whether it is saved, the clock, and the next action. */
function TestActions({ showClock, look, label, disabled, onRun }) {
  return (
    <>
      <SaveStatus />
      <div
        className="h-5 w-px bg-[#e4e2f0] dark:bg-white/[0.07] hidden sm:block"
        data-oid="15qptnk"
      />
      {showClock && <WritingTestClock data-oid="rbk722v" />}
      <Button
        onClick={onRun}
        disabled={disabled}
        aria-label={label}
        className="flex items-center gap-1 sm:gap-1.5 font-bold px-2.5 sm:px-4 h-7.5 sm:h-8.5 rounded-lg sm:rounded-full bg-[#5a63df] hover:bg-[#4d55c7] text-white border-0 shadow-xs transition-all duration-200 active:scale-[0.98] disabled:opacity-75 disabled:hover:scale-100 text-[10px] sm:text-xs uppercase tracking-wide"
        data-oid="ua-kwyv"
      >
        <HeaderActionLabel look={look} />
      </Button>
    </>
  );
}

/** Whether the open task has any text that leaving would abandon. */
const hasDraftText = () =>
  Boolean((useWritingTestStore.getState().getCurrentDraft() || '').replace(/<[^>]*>/g, ' ').trim());

/** Which kind of test this is; the word "Mode" is dropped on smaller screens. */
function ModePill({ isExam }) {
  const name = isExam ? 'Exam' : 'Practice';
  return (
    <Pill
      tone={isExam ? 'accent' : 'neutral'}
      className={cn(
        'h-4 rounded-full px-1.5 py-0 text-[8px] font-bold tracking-[0.08em] leading-none select-none whitespace-nowrap shrink-0 hidden min-[440px]:inline-flex',
        !isExam &&
          'border-slate-200/90 bg-slate-100/80 text-slate-600 dark:border-white/12 dark:bg-white/6 dark:text-slate-300'
      )}
    >
      <span className="hidden lg:inline">{name} Mode</span>
      <span className="lg:hidden">{name}</span>
    </Pill>
  );
}

const OfficialBadge = () => (
  <span
    className={cn(
      TEST_HEADER_BADGE,
      'hidden min-[380px]:inline-flex shrink-0 whitespace-nowrap border-amber-500/30 bg-amber-500/[0.08] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/[0.14] dark:text-amber-300'
    )}
    data-oid="h9rc23x"
  >
    <ShieldCheck
      className="w-2.5 h-2.5 stroke-[2.25] text-amber-600 dark:text-amber-300 shrink-0"
      data-oid="s_:7hbv"
    />
    <span>Official</span>
  </span>
);

function TitleMeta({ task, report, activeType, mode }) {
  return (
    <div className={cn(TEST_HEADER_META, 'mt-0.5 flex-nowrap overflow-hidden')} data-oid="qtfjfp2">
      <span
        className="font-semibold text-slate-600 dark:text-slate-300 shrink-0 whitespace-nowrap text-[10px] sm:text-[11px]"
        data-oid="y3ia:a_"
      >
        {report?.dateLabel || activeType || 'Writing'}
      </span>
      <span
        className={cn(
          'h-2.5 w-px bg-slate-300/80 dark:bg-white/15 shrink-0 hidden',
          report ? 'min-[440px]:inline-block' : 'min-[360px]:inline-block'
        )}
        aria-hidden="true"
      />
      {task?.is_official_cambridge && <OfficialBadge />}
      {mode && <ModePill isExam={mode === 'exam'} />}
    </div>
  );
}

/** The test's name, then which task or date this is and what kind of test. `mode` is null before it starts. */
function TitleBlock({ task, report, activeType, mode }) {
  const title = task?.title || 'Writing Task';
  return (
    <div
      className={cn(
        'flex flex-col min-w-0 sm:max-w-[360px] md:max-w-md lg:max-w-lg',
        // A report has this line to itself on phones; a test shares it with the clock.
        !report && 'max-w-[160px] min-[380px]:max-w-[210px] min-[480px]:max-w-[280px]'
      )}
      data-oid="m4bipk0"
    >
      <h1
        className="text-[12px] sm:text-[14px] md:text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug truncate"
        title={title}
        data-oid="in06s0r"
      >
        {title}
      </h1>
      <TitleMeta task={task} report={report} activeType={activeType} mode={mode} />
    </div>
  );
}

/**
 * WritingHeader
 *
 * Floating header containing navigation, task switcher, timer, and primary action buttons.
 * `report` is set while a report is on screen: its language, PDF and next-step
 * controls take the place of the test's timer and buttons.
 */
export function WritingHeader({
  task,
  handleGetFeedback,
  handleSwitchTask,
  testMode = 'practice',
  onSubmit,
  onViewResults,
  isAwaitingStart = false,
  selectedMode = 'practice',
  onModeChange,
  examEligibility = { eligible: true, reason: '' },
  onStart,
  isStarting = false,
  report = null,
}) {
  const activeType = useWritingTestStore((state) => state.activeType);
  const isAnalyzing = useWritingTestStore((state) => state.isAnalyzing);
  const { look, openHere, runAction } = useHeaderAction({
    testMode,
    handleGetFeedback,
    handleSwitchTask,
    onSubmit,
    onViewResults,
  });
  const currentFeedback = useWritingTestStore((state) => state.currentFeedback);
  const setShowExitDialog = useWritingTestStore((state) => state.setShowExitDialog);
  const leave = () => {
    if (!currentFeedback && hasDraftText()) setShowExitDialog(true);
    else window.history.back();
  };

  return (
    <div className="sticky top-0 z-50 w-full px-2 py-0.5 sm:px-3 sm:py-1" data-oid=":8ypqdh">
      <div
        className={cn(
          TEST_HEADER_SHELL,
          'flex items-center justify-between gap-2 px-2.5 py-1 sm:px-3.5 sm:py-1.5',
          // Phones give the report's own controls a line of their own.
          report && 'flex-wrap md:flex-nowrap'
        )}
        data-oid="djy-d0b"
      >
        {/* Left: Navigation & Info */}
        <div className="flex items-center gap-1 sm:gap-3 min-w-0" data-oid="yr5-_xk">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Exit writing test"
            onClick={leave}
            className={TEST_HEADER_BACK}
            data-oid="hk29.7f"
          >
            <ArrowLeft
              className="w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200 group-hover:-translate-x-0.5 stroke-[2.5]"
              data-oid="9sfx_0v"
            />
          </Button>

          <TitleBlock
            task={task}
            report={report}
            activeType={activeType}
            mode={isAwaitingStart ? null : testMode}
          />
        </div>

        {/* A finished report has its own switch, so a second one is never shown. */}
        {!report?.hasTaskTabs && <TaskSwitch activeType={activeType} onSwitch={handleSwitchTask} />}

        {/* Right: Timer & Actions */}
        <div
          className={cn(
            'flex items-center gap-1 sm:gap-2 md:gap-3 shrink-0',
            report && 'max-md:w-full'
          )}
          data-oid="b:e6vdz"
        >
          {report && <div ref={report.hostRef} className="flex w-full items-center empty:hidden" />}
          {report?.finished ? null : isAwaitingStart ? (
            <TestModeHeaderControl
              selectedMode={selectedMode}
              onModeChange={onModeChange}
              examEligibility={examEligibility}
              onStart={onStart}
              isStarting={isStarting}
              isAwaitingStart={isAwaitingStart}
            />
          ) : (
            <TestActions
              showClock={!openHere}
              look={isAnalyzing ? ANALYZING_LOOK : look}
              label={isAnalyzing ? 'Analyzing response' : look.aria}
              disabled={isAnalyzing}
              onRun={runAction}
            />
          )}
        </div>
      </div>
    </div>
  );
}
