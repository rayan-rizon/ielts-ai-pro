/**
 * Study time from onboarding is a guide, not a limit: learners guess it, and a
 * free evening should turn into more practice rather than a refusal. These pure
 * helpers let the Study plan page say "this is more than usual" instead of "no",
 * offer the next task on a day with spare time, and suggest a better study time
 * only when two weeks of real practice show the saved one is wrong.
 */
import { buildHistoryDays, getPlanAttention } from './studyPlanModel';

const MIN_BOOKABLE_MINUTES = 20;
/** Unfinished planned minutes one day may hold; the server enforces the same limit. */
export const MAX_DAY_MINUTES = 240;
const MORE_THAN_PLANNED = 1.3;
const FEW_PLANNED_DAYS_KEPT = 1 / 3;

const STUDY_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const minutesOf = (item) => Number(item?.estimated_minutes || item?.estimated_time || 0);
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const weekdayCapacity = (availability, dateKey) => {
  const weekday = STUDY_DAYS[(new Date(`${dateKey}T12:00:00Z`).getUTCDay() + 6) % 7];
  return Number(availability?.days?.[weekday] || 0);
};

/** Unfinished minutes already planned on `dateKey`, leaving out the task being moved. */
export function plannedMinutesOn({ task, dateKey, days = [] }) {
  const planned = days.find((day) => day.dateKey === dateKey);
  return (planned?.tasks || [])
    .filter((other) => other.id !== task?.id && !other.is_completed)
    .reduce((total, other) => total + minutesOf(other), 0);
}

/**
 * A heads-up for a move the learner may still make: a rest day, or a day that
 * goes past their usual study time. Null when the day fits as planned.
 */
export function getMoveNote({ task, dateKey, days = [], availability }) {
  const capacity = weekdayCapacity(availability, dateKey);
  const total = plannedMinutesOn({ task, dateKey, days }) + minutesOf(task);
  if (capacity < MIN_BOOKABLE_MINUTES) return `Rest day · ${total} min`;
  return total > capacity ? `${total} min, more than your usual ${capacity}` : null;
}

const hasOpenTask = (day) => (day?.tasks || []).some((task) => !task.is_completed);
const firstOpenTask = (day) => (day.tasks || []).find((task) => !task.is_completed && task.id);

/**
 * The next unfinished session to pull into today once today's plan is done (or
 * today has none), so spare time turns into practice. Null when nothing waits.
 */
export function getExtraPracticeTask({ days = [], todayKey }) {
  if (hasOpenTask(days.find((day) => day.dateKey === todayKey))) return null;
  const later = days.filter((day) => day.dateKey > todayKey && !day.isExamDay);
  return later.map(firstOpenTask).find(Boolean) || null;
}

/** What the plan changed after missed days, in the server's own words. */
export function getRecoveryAttention(path) {
  const recovery = path?.recovery;
  if (!recovery) return null;
  const carried = Number(recovery.carried_count) || 0;
  if (!recovery.returning_after_break && !carried) return null;
  return {
    kind: 'recovery',
    tone: 'info',
    title: recovery.returning_after_break
      ? 'Welcome back'
      : `${plural(carried, 'missed session')} moved forward`,
    detail: path.why_plan_changed || null,
  };
}

const weeklyCapacityOf = (availability) =>
  STUDY_DAYS.reduce((total, day) => total + Number(availability?.days?.[day] || 0), 0);

/** Two rolling weeks of proven practice well above the saved weekly time. */
function moreTimeSuggestion(weeks, weeklyCapacity) {
  const lastTwo = weeks.slice(-2);
  const busyWeek = (week) => week.minutes >= weeklyCapacity * MORE_THAN_PLANNED;
  if (weeklyCapacity <= 0) return null;
  if (lastTwo.length < 2 || !lastTwo.every(busyWeek)) return null;
  const average = Math.round((lastTwo[0].minutes + lastTwo[1].minutes) / 2);
  return {
    kind: 'study_time',
    tone: 'info',
    title: 'You are studying more than your plan',
    detail: `About ${average} min a week against ${weeklyCapacity} planned. Add that time so the plan can use it.`,
    action: 'customize',
  };
}

/** Most planned days of two weeks left unused by a learner who still practises. */
function otherDaysSuggestion(log, availability, todayKey) {
  const studyDays = buildHistoryDays({ log, availability, todayKey, days: 14 }).filter(
    (day) => day.status !== 'rest'
  );
  const kept = studyDays.filter((day) => day.status === 'practised').length;
  const enoughDays = studyDays.length >= 6 && kept > 0;
  if (!enoughDays || kept / studyDays.length > FEW_PLANNED_DAYS_KEPT) return null;
  return {
    kind: 'study_time',
    tone: 'info',
    title: 'Your study days may not fit your week',
    detail: `You practised on ${kept} of ${studyDays.length} planned days in two weeks. Pick the days and time you can keep.`,
    action: 'customize',
  };
}

/**
 * Suggests changing the saved study time only on two weeks of evidence: proven
 * practice well above the plan, or most planned days left unused while the
 * learner is still practising. A single busy or quiet week says nothing.
 */
export function getStudyTimeSuggestion({ weeks = [], log = {}, availability, todayKey }) {
  return (
    moreTimeSuggestion(weeks, weeklyCapacityOf(availability)) ||
    otherDaysSuggestion(log, availability, todayKey)
  );
}

/** The one message worth showing: missed-day recovery, then drift, then study time. */
export function pickPlanAttention({ path, history, missedDays, availability, todayKey }) {
  return (
    getRecoveryAttention(path) ||
    getPlanAttention({ daysSincePractice: history.daysSincePractice, missedDays }) ||
    getStudyTimeSuggestion({ weeks: history.weeks, log: history.log, availability, todayKey })
  );
}
