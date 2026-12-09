import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, Pill } from '@/features/dashboard/components/primitives';
import CustomizeGoalsModal from './CustomizeGoalsModal';
import FirstTestPanel from './FirstTestPanel';
import ExtraPracticeBar from './ExtraPracticeBar';
import PlanAlert from './PlanAlert';
import PlanCalendar from './PlanCalendar';
import PlanPracticeCard from './PlanPracticeCard';
import { FocusSkillsCard } from './EvidenceCards';
import NextWeekCard from './NextWeekCard';
import PlanRunway from './PlanRunway';
import TaskPanel from './TaskPanel';
import { findNextByDate, heldSkills } from './runwayModel';
import { formatMinutes } from './dashboardUtils';
import { buildPracticeHistory, summarizeWeek, taskKey } from './studyPlanModel';
import { useLearningPathDashboard } from './useLearningPathDashboard';
import { pickPlanAttention } from './planFlexibility';

const SKELETON_BLOCK =
  'animate-pulse rounded-xl border border-[#e4e2f0] bg-[#f4f3fb] motion-reduce:animate-none dark:border-white/[0.07] dark:bg-white/4';

/** Mirrors the real layout so nothing reflows when the plan arrives. */
function StudyPlanLoadingView() {
  return (
    <div className="space-y-3" aria-label="Loading study plan">
      <div className={`h-[260px] ${SKELETON_BLOCK}`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className={`h-[440px] ${SKELETON_BLOCK}`} />
        <div className={`h-[440px] ${SKELETON_BLOCK}`} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className={`h-[200px] ${SKELETON_BLOCK}`} />
        <div className={`h-[200px] ${SKELETON_BLOCK}`} />
      </div>
    </div>
  );
}

const DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_SHORT = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

/** "Mon, Wed and Sat for 45 min" from the saved availability. */
function describeStudyDays(availability) {
  const days = DAY_ORDER.filter((day) => Number(availability?.days?.[day] || 0) > 0);
  if (!days.length) return null;
  const names = days.map((day) => DAY_SHORT[day]);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const minutes = new Set(days.map((day) => Number(availability.days[day])));
  const length = minutes.size === 1 ? ` for ${formatMinutes([...minutes][0])}` : '';
  return `${list}${length}`;
}

function PageHeader({ refreshing, planUpdateAvailable, onRefresh, onCustomize }) {
  const button =
    'inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#e4e2f0] bg-white px-2.5 text-[11px] font-bold text-slate-600 transition-all duration-150 ease-smooth-out hover:border-[#5a63df]/35 hover:text-[#5a63df] hover:-translate-y-0.5 hover:shadow-xs active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/50 disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-[#b8bdff]';
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Study plan
        </h1>
      </div>
      <div className="flex items-center gap-2">
        {planUpdateAvailable && <Pill tone="accent">New results to apply</Pill>}
        <button type="button" className={button} onClick={onRefresh} disabled={refreshing}>
          <RefreshCw
            className={cn('h-3 w-3', refreshing && 'animate-spin motion-reduce:animate-none')}
            aria-hidden="true"
          />
          {refreshing ? 'Checking…' : 'Check for updates'}
        </button>
        <button type="button" className={button} onClick={onCustomize}>
          Edit plan
        </button>
      </div>
    </header>
  );
}

function StudyPlanView({ dashboard, history, todayKey }) {
  const [dismissed, setDismissed] = useState(false);
  const [selectedKey, setSelectedKey] = useState(null);
  const {
    customizeOpen,
    setCustomizeOpen,
    savingGoals,
    refreshing,
    planUpdateAvailable,
    goalDraft,
    setGoalDraft,
    user,
    path,
    evidence,
    examDate,
    daysLeft,
    examDatePassed,
    availability,
    planDays,
    sevenDays,
    phases,
    readiness,
    targetBand,
    primaryTask,
    startTask,
    toggleTask,
    rescheduleTask,
    refreshPlan,
    saveGoals,
  } = dashboard;

  // "Next" is the first unfinished session by date, the way the calendar reads.
  // The value-ranked task is only the fallback when nothing is scheduled.
  const nextTask = findNextByDate(sevenDays) || primaryTask;
  const { selectedTask, selectedDay, plannedMinutes, doneMinutes } = summarizeWeek({
    days: sevenDays,
    selectableDays: planDays,
    primaryTask: nextTask,
    selectedKey,
  });
  const canReschedule = path?.version === 2;
  const missedDays = history.historyDays.filter((day) => day.status === 'missed').length;
  const attention = dismissed
    ? null
    : pickPlanAttention({ path, history, missedDays, availability, todayKey });
  const openCustomize = () => setCustomizeOpen(true);
  const selectTask = (task) => setSelectedKey(taskKey(task));
  const studyDays = describeStudyDays(availability);

  return (
    <div className="space-y-3">
      <PageHeader
        refreshing={refreshing}
        planUpdateAvailable={planUpdateAvailable}
        onRefresh={refreshPlan}
        onCustomize={openCustomize}
      />

      <PlanAlert
        attention={attention}
        missedDays={missedDays}
        onDismiss={() => setDismissed(true)}
        onAction={openCustomize}
      />

      {canReschedule && (
        <ExtraPracticeBar
          days={planDays}
          todayKey={todayKey}
          onReschedule={rescheduleTask}
          onSelect={selectTask}
        />
      )}

      <PlanPracticeCard />

      <PlanRunway
        planDays={planDays}
        phases={phases}
        daysLeft={daysLeft}
        examDate={examDate}
        examDatePassed={examDatePassed}
        plannedMinutes={plannedMinutes}
        doneMinutes={doneMinutes}
        selectedKey={taskKey(selectedTask)}
        nextKey={taskKey(nextTask)}
        onSelect={selectTask}
        onCustomize={openCustomize}
        held={heldSkills(readiness, targetBand)}
      />

      {/* Calendar and the selected session share one row and one height. */}
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 min-w-0 lg:order-1">
          <PlanCalendar
            days={planDays}
            historyDays={history.historyDays}
            todayKey={todayKey}
            selectedKey={taskKey(selectedTask)}
            canReschedule={canReschedule}
            onSelect={selectTask}
            onReschedule={rescheduleTask}
          />
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <TaskPanel
            task={selectedTask}
            day={selectedDay}
            days={planDays}
            todayKey={todayKey}
            availability={availability}
            canReschedule={canReschedule}
            onStart={startTask}
            onToggle={toggleTask}
            onReschedule={rescheduleTask}
          />
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_340px] [&>section]:h-full">
        <NextWeekCard
          days={planDays.slice(7, 14)}
          selectedKey={taskKey(selectedTask)}
          onSelect={selectTask}
        />
        <FocusSkillsCard evidence={evidence} onStart={startTask} />
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#e4e2f0] px-1 pt-3 text-[13px] dark:border-white/[0.07]">
        <p className={MUTED}>
          {studyDays ? (
            <>
              You study <b className="text-slate-800 dark:text-slate-100">{studyDays}</b>.{' '}
            </>
          ) : null}
          <button
            type="button"
            onClick={openCustomize}
            className="font-bold text-[#4a52c9] underline-offset-4 hover:underline dark:text-[#afb5ff]"
          >
            Change study time
          </button>
        </p>
        <p className={cn('text-[12px]', MUTED)}>
          Finished tasks are never turned into a predicted IELTS score.{' '}
          <Link
            to="/analytics"
            className="font-bold text-[#4a52c9] underline-offset-4 hover:underline dark:text-[#afb5ff]"
          >
            See scores and streaks in Analytics
          </Link>
        </p>
      </footer>

      <CustomizeGoalsModal
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        goalDraft={goalDraft}
        setGoalDraft={setGoalDraft}
        savingGoals={savingGoals}
        onSaveGoals={saveGoals}
        user={user}
      />
    </div>
  );
}

export default function StudyPlanDashboard(props) {
  const { isLoading, stats, activityByKey } = props;
  const dashboard = useLearningPathDashboard(props);
  const sessions = useMemo(() => stats?.sessions || [], [stats?.sessions]);
  const { sevenDays, availability } = dashboard;
  const timezone = availability?.timezone || 'UTC';
  const todayKey = sevenDays[0]?.dateKey;

  const history = useMemo(
    () =>
      todayKey
        ? buildPracticeHistory({ sessions, activityByKey, timezone, availability, todayKey })
        : null,
    [sessions, activityByKey, timezone, availability, todayKey]
  );

  if (isLoading) return <StudyPlanLoadingView />;
  if (!dashboard.hasTestEvidence && !props.previewMode) {
    return (
      <div className="space-y-3">
        <PlanPracticeCard />
        <FirstTestPanel
          navigate={props.navigate}
          hasPreviousTests={stats?.totalTests > 0}
          awaitingScore={sessions.some((session) =>
            ['pending', 'processing'].includes(session.evaluation_status)
          )}
        />
      </div>
    );
  }

  return (
    <StudyPlanView
      dashboard={{ ...dashboard, user: props.user }}
      history={history}
      todayKey={todayKey}
    />
  );
}
