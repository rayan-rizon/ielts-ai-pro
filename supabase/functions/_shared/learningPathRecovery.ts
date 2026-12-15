/**
 * Recovery after missed study days, for the study plan generator (learningPathV2).
 *
 * When a plan rolls forward, tasks left on past days used to disappear. The most
 * important ones (scored module work and confirmed repairs) now come back on the
 * next days that have room, without stacking extra work onto a day. A learner who
 * did nothing for a whole week gets two lighter days to restart, never a backlog.
 */

const DAY_NAMES = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

/** At most this many missed tasks return; the rest are dropped, never piled up. */
export const MAX_CARRIED_TASKS = 3;
/** Days without a finished task that count as a break. */
export const BREAK_DAYS = 7;
/** Study days that stay light after a break. */
export const REENTRY_LIGHT_DAYS = 2;
const REENTRY_MAX_MINUTES = 30;
const MIN_TASK_MINUTES = 20;

const PRIORITY_RANK: Record<string, number> = { low: 0, medium: 1, high: 2 };
const CARRIED_TYPES = new Set([
  'targeted_drill',
  'targeted_repair',
  'practice_assessment',
  'diagnostic',
  'grammar_diagnostic',
  'exam_assessment',
  'timed_assessment',
]);

const rankOf = (task: any) => PRIORITY_RANK[String(task?.priority)] ?? 1;
const minutesOf = (task: any) => Number(task?.estimated_time) || 0;
const dateOf = (task: any, activityDates: Record<string, any>) =>
  String(activityDates[task?.activity_key] || task?.scheduled_date || '').slice(0, 10);
const dayNameFor = (date: string) => DAY_NAMES[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
const addDaysTo = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const flatTasks = (schedule: Record<string, any[]> | null | undefined) =>
  Object.values(schedule || {}).flatMap((tasks) => (Array.isArray(tasks) ? tasks : []));

/** Worth bringing back: scored module work or a confirmed repair, carried at most once. */
const isCarryable = (task: any) =>
  !task?.carried_from && (CARRIED_TYPES.has(task?.activity_type) || rankOf(task) === 2);

/**
 * The unfinished tasks from days before today that should come back: most
 * important first, then the most recent, one per focus, at most three.
 */
export function findMissedTasks({
  previousSchedule,
  activityDates = {},
  completedKeys,
  today,
}: {
  previousSchedule: Record<string, any[]> | null | undefined;
  activityDates?: Record<string, any>;
  completedKeys: Set<string>;
  today: string;
}) {
  const seen = new Set<string>();
  return flatTasks(previousSchedule)
    .map((task) => ({ task, date: dateOf(task, activityDates) }))
    .filter(
      ({ task, date }) =>
        date && date < today && !completedKeys.has(task.activity_key) && isCarryable(task)
    )
    .sort((a, b) => rankOf(b.task) - rankOf(a.task) || b.date.localeCompare(a.date))
    .filter(({ task }) => {
      const focus = `${task.module}:${task.evidence_key}`;
      if (seen.has(focus)) return false;
      seen.add(focus);
      return true;
    })
    .slice(0, MAX_CARRIED_TASKS)
    .map(({ task, date }) => ({ ...task, scheduled_date: date }));
}

type DaySlot = { key: string; date: string; tasks: any[]; capacity: number };

/** A schedule keyed by date names its day; one keyed by weekday takes it from its tasks. */
const slotDate = (key: string, tasks: any[]) =>
  /^\d{4}-\d{2}-\d{2}$/.test(key)
    ? key
    : String(tasks.find((task) => task?.scheduled_date)?.scheduled_date || '');

const daySlots = (schedule: Record<string, any[]>, availability: any, today: string): DaySlot[] =>
  Object.entries(schedule)
    .map(([key, tasks]) => {
      const date = slotDate(key, tasks);
      const capacity = date ? Number(availability?.days?.[dayNameFor(date)]) || 0 : 0;
      return { key, date, tasks, capacity };
    })
    .filter((slot) => slot.date >= today && slot.capacity >= MIN_TASK_MINUTES)
    .sort((a, b) => a.date.localeCompare(b.date));

/** A task a returning one may take the place of: never one already done, carried or fixed. */
const canGiveWay = (task: any, missed: any, completedKeys: Set<string>) =>
  !completedKeys.has(task.activity_key) &&
  !task.carried_from &&
  !['exam_assessment', 'vocabulary_review'].includes(task.activity_type) &&
  (task.is_optional || rankOf(task) < rankOf(missed));

function placeOn(slot: DaySlot, missed: any, completedKeys: Set<string>) {
  if (slot.tasks.some((task) => task.carried_from)) return false;
  if (slot.tasks.some((task) => task.evidence_key === missed.evidence_key)) return false;
  const used = slot.tasks.reduce((total, task) => total + minutesOf(task), 0);
  const carried = carriedCopy(missed, slot.date);
  if (used + minutesOf(missed) <= slot.capacity) {
    slot.tasks.push(carried);
    return true;
  }
  const donor = [...slot.tasks]
    .reverse()
    .find(
      (task) =>
        canGiveWay(task, missed, completedKeys) &&
        used - minutesOf(task) + minutesOf(missed) <= slot.capacity
    );
  if (!donor) return false;
  slot.tasks[slot.tasks.indexOf(donor)] = carried;
  return true;
}

function carriedCopy(missed: any, date: string) {
  const parts = String(missed.activity_key || '').split(':');
  return {
    ...missed,
    carried_from: missed.scheduled_date,
    scheduled_date: date,
    scheduled_day: dayNameFor(date),
    is_optional: false,
    activity_key: ['v2', date, ...parts.slice(2), 'catch-up'].join(':'),
    reason: `Missed on an earlier day, so it moved here. ${missed.reason || ''}`.trim(),
  };
}

/**
 * Puts each missed task on the earliest coming study day with room for it, one
 * per day. A full day gives up an optional or lower-priority task instead of
 * growing, so the day never runs past the learner's study time.
 */
export function carryMissedTasks(
  schedule: Record<string, any[]>,
  missed: any[],
  {
    availability,
    today,
    completedKeys = new Set<string>(),
  }: { availability: any; today: string; completedKeys?: Set<string> }
) {
  const slots = daySlots(schedule, availability, today);
  const carried = missed.filter((task) => slots.some((slot) => placeOn(slot, task, completedKeys)));
  return { schedule, carried };
}

/**
 * True when a learner who has had a plan for a week finished nothing in it: the
 * next days restart gently instead of asking for a full week at once.
 */
export function isReturningAfterBreak({
  lastCompletedDate,
  previousStartDate,
  today,
}: {
  lastCompletedDate: string | null;
  previousStartDate: string;
  today: string;
}) {
  const breakStart = addDaysTo(today, -BREAK_DAYS);
  if (previousStartDate > breakStart) return false;
  return !lastCompletedDate || lastCompletedDate <= breakStart;
}

/**
 * The first study days after a break keep one short session each: the most
 * important task of the day, at most 30 minutes (Writing keeps its official task
 * time). The days after them are the normal plan.
 */
export function lightenReentryDays(
  schedule: Record<string, any[]>,
  { availability, today }: { availability: any; today: string }
) {
  const lightDates: string[] = [];
  daySlots(schedule, availability, today)
    .filter((slot) => slot.tasks.length)
    .slice(0, REENTRY_LIGHT_DAYS)
    .forEach((slot) => {
      const first = [...slot.tasks].sort(
        (a, b) =>
          Number(Boolean(b.carried_from)) - Number(Boolean(a.carried_from)) ||
          rankOf(b) - rankOf(a) ||
          Number(a.is_optional) - Number(b.is_optional)
      )[0];
      const minutes =
        first.module === 'writing'
          ? minutesOf(first)
          : Math.max(MIN_TASK_MINUTES, Math.min(minutesOf(first), REENTRY_MAX_MINUTES));
      schedule[slot.key] = [{ ...first, estimated_time: minutes, is_optional: false }];
      lightDates.push(slot.date);
    });
  return lightDates;
}

const focusOf = (task: any) => `${task?.module}:${task?.evidence_key}`;

/**
 * Missed tasks the new schedule does not already cover. A plan rebuilt from
 * new results plans its focus areas afresh, so a missed task whose focus is
 * already in it would only repeat that work.
 */
export function withoutPlannedFocus(missed: any[], schedule: Record<string, any[]>) {
  const planned = new Set(flatTasks(schedule).map(focusOf));
  return missed.filter((task) => !planned.has(focusOf(task)));
}

/**
 * Brings missed work back after a roll or a rebuild from new results, and
 * restarts gently after a break. A rebuild (`replanned`) skips missed tasks
 * whose focus the new schedule already holds. Returns what changed so the plan
 * can say so plainly.
 */
export function recoverMissedWork({
  schedule,
  previousSchedule,
  activityDates = {},
  completedKeys,
  lastCompletedDate,
  previousStartDate,
  availability,
  today,
  replanned = false,
}: {
  schedule: Record<string, any[]>;
  previousSchedule: Record<string, any[]> | null | undefined;
  activityDates?: Record<string, any>;
  completedKeys: Set<string>;
  lastCompletedDate: string | null;
  previousStartDate: string;
  availability: any;
  today: string;
  /** The schedule was rebuilt from new results rather than rolled forward. */
  replanned?: boolean;
}) {
  const found = findMissedTasks({ previousSchedule, activityDates, completedKeys, today });
  const missed = replanned ? withoutPlannedFocus(found, schedule) : found;
  const { carried } = carryMissedTasks(schedule, missed, { availability, today, completedKeys });
  const returning = isReturningAfterBreak({ lastCompletedDate, previousStartDate, today });
  const lightDates = returning ? lightenReentryDays(schedule, { availability, today }) : [];
  return {
    schedule,
    recovery: {
      missed_count: missed.length,
      carried_count: carried.length,
      returning_after_break: returning,
      light_dates: lightDates,
    },
  };
}

/** Plain words for what recovery changed; null when nothing did. */
export function recoveryMessage(recovery: any) {
  if (!recovery) return null;
  const carried = Number(recovery.carried_count) || 0;
  const sessions = `${carried} missed session${carried === 1 ? '' : 's'}`;
  if (recovery.returning_after_break) {
    return carried
      ? `Welcome back. The next two study days are lighter, and ${sessions} from last week ${carried === 1 ? 'is' : 'are'} back in the plan.`
      : 'Welcome back. The next two study days are lighter so you can restart without a backlog.';
  }
  return carried
    ? `${sessions} moved into the coming days so ${carried === 1 ? 'it still gets' : 'they still get'} done.`
    : null;
}
