/**
 * Geometry for the study plan runway: one line from today to exam day.
 *
 * Positions are day offsets from today. The plan itself only covers the next
 * few weeks (the generator plans up to 30 days), so sessions are drawn only
 * where the plan has them; the stretch after the last planned day is reported
 * separately instead of being filled with invented sessions.
 */

const DAY_MS = 86_400_000;

export const daysBetweenKeys = (fromKey, toKey) =>
  Math.round(
    (Date.parse(`${String(toKey).slice(0, 10)}T00:00:00Z`) -
      Date.parse(`${String(fromKey).slice(0, 10)}T00:00:00Z`)) /
      DAY_MS
  );

const taskMinutes = (task) => Number(task?.estimated_time || task?.estimated_minutes || 0);

function buildStages(phases, todayKey, span) {
  return phases
    .filter((phase) => phase.status !== 'Completed' && phase.start_date && phase.end_date)
    .map((phase) => ({
      key: phase.key,
      name: phase.shortName || phase.title || phase.key,
      dateRange: phase.dateRange || null,
      current: phase.status === 'In Progress',
      start: Math.max(0, daysBetweenKeys(todayKey, phase.start_date)),
      end: Math.min(span, daysBetweenKeys(todayKey, phase.end_date) + 1),
    }))
    .filter((stage) => stage.end > stage.start);
}

function buildTicks(todayKey, span) {
  const ticks = [];
  const today = new Date(`${todayKey}T12:00:00`);
  const firstSunday = (7 - today.getDay()) % 7 || 7;
  for (let offset = firstSunday; offset < span - 2; offset += 7) {
    const date = new Date(today);
    date.setDate(date.getDate() + offset);
    ticks.push({ offset, date });
  }
  return ticks;
}

/**
 * @param {object} args
 * @param {Array} args.planDays   computePlanDays output (today first)
 * @param {Array} args.phases     buildRoadmapViewModel output
 * @param {number|null} args.daysLeft  days until the exam, or null without one
 * @param {boolean} args.examDatePassed
 */
export function buildRunway({
  planDays = [],
  phases = [],
  daysLeft = null,
  examDatePassed = false,
}) {
  const todayKey = planDays[0]?.dateKey;
  if (!todayKey) return null;

  const hasExam = !examDatePassed && Number.isFinite(daysLeft) && daysLeft > 0;
  const plannedDays = planDays.filter((day) => !day.isExamDay);
  const offsetOf = (day) => daysBetweenKeys(todayKey, day.dateKey);
  const sessions = plannedDays.flatMap((day) => {
    const offset = offsetOf(day);
    return day.tasks
      .filter((task) => !task.is_optional)
      .map((task) => ({ task, offset, dateKey: day.dateKey, thisWeek: offset < 7 }));
  });
  const remaining = sessions.filter((session) => !session.task.is_completed);
  const lastPlanned = plannedDays.at(-1);
  const lastPlannedOffset = lastPlanned ? offsetOf(lastPlanned) : 0;
  const span = hasExam ? daysLeft : Math.max(lastPlannedOffset + 1, 7);

  const completedStages = phases.filter((phase) => phase.status === 'Completed');

  return {
    todayKey,
    span,
    hasExam,
    sessions,
    sessionsLeft: remaining.length,
    minutesLeft: remaining.reduce((total, session) => total + taskMinutes(session.task), 0),
    plannedThrough: lastPlanned?.date || null,
    plannedUntilExam: hasExam && lastPlannedOffset + 1 >= span,
    planEnd: Math.min(span, lastPlannedOffset + 1),
    stages: buildStages(phases, todayKey, span),
    completedStages: completedStages.length,
    lastCompletedStage: completedStages.at(-1)?.shortName || null,
    stageCount: phases.length,
    ticks: buildTicks(todayKey, span),
  };
}

/** The first unfinished session by date: what "next" means to a learner. */
export function findNextByDate(days = []) {
  for (const day of days) {
    const task = day.tasks?.find((item) => !item.is_completed && !item.is_optional);
    if (task) return task;
  }
  return null;
}

/**
 * Skills held at the target: at or above it across at least three scored tests,
 * with no recent test more than half a band short. Mirrors the plan generator's
 * "confirmed" standing, so the page explains a skill the plan rests on purpose.
 */
export function heldSkills(readiness, targetBand) {
  const target = Number(targetBand);
  const held = {};
  Object.entries(readiness?.modules || {}).forEach(([module, data]) => {
    const median = Number(data?.median);
    const lowest = Number(data?.observed_range?.[0] ?? data?.median);
    if (
      Number.isFinite(target) &&
      Number(data?.sample_count) >= 3 &&
      Number.isFinite(median) &&
      median >= target &&
      lowest >= target - 0.5
    ) {
      held[module] = median;
    }
  });
  return held;
}
