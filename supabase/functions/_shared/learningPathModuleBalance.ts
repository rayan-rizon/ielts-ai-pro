/**
 * Weekly module balance for the study plan generator (learningPathV2).
 *
 * Every IELTS module is planned every week so the plan builds the whole band
 * score; the modules furthest below the target come first. A module only counts
 * as secure once it holds the target across several recent scored tests.
 */

const BAND_MODULES = ['reading', 'writing', 'listening', 'speaking'] as const;

const roundBand = (value: number) => Math.round(value * 2) / 2;
const isScoredMedian = (median: unknown) =>
  median !== null && median !== undefined && Number.isFinite(Number(median));
const isIeltsModule = (module: string) => BAND_MODULES.includes(module as any);

/** The date key of the day before the test (or the first day when the test is that close). */
export function eveOfTestDateKey(startDateKey: string, daysUntilExam: number | null) {
  if (daysUntilExam === null) return null;
  const start = Date.parse(`${startDateKey}T00:00:00Z`);
  return new Date(start + Math.max(0, daysUntilExam - 1) * 86_400_000).toISOString().slice(0, 10);
}

/** Scored tests a module needs at or above the target before the plan treats it as secure. */
export const CONFIRMED_STANDING_MIN_SAMPLES = 3;

export type ModuleStanding = {
  status: 'unscored' | 'below' | 'unconfirmed' | 'confirmed';
  gap: number;
  sample_count: number;
};

/**
 * How far each module can be trusted. A module is only 'confirmed' when its median
 * reaches the target across at least three recent scored tests and none of them
 * fell more than half a band short: one or two good results are not consistency.
 */
/** At the target across enough tests, and no recent test more than half a band short. */
function heldConsistently(data: any, targetBand: number) {
  const lowest = Number(data.observed_range?.[0] ?? data.median);
  return data.sample_count >= CONFIRMED_STANDING_MIN_SAMPLES && lowest >= targetBand - 0.5;
}

function standingFor(data: any, targetBand: number): ModuleStanding {
  const scored = { ...data, sample_count: Number(data?.sample_count) || 0 };
  const sample_count = scored.sample_count;
  if (sample_count < 2 || !isScoredMedian(scored.median)) {
    return { status: 'unscored', gap: 0, sample_count };
  }
  const gap = Math.max(0, roundBand(targetBand - Number(scored.median)));
  if (gap > 0) return { status: 'below', gap, sample_count };
  const status = heldConsistently(scored, targetBand) ? 'confirmed' : 'unconfirmed';
  return { status, gap, sample_count };
}

export function getModuleStanding(readiness: any, targetBand = 7) {
  const standing: Record<string, ModuleStanding> = {};
  BAND_MODULES.forEach((module) => {
    standing[module] = standingFor(readiness?.modules?.[module], targetBand);
  });
  return standing;
}

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Tasks the weekly balance must never swap: exam-eve recaps, Exam Mode, checkpoints, vocabulary. */
const isFixedTask = (task: any, eveDateKey: string | null) =>
  (eveDateKey !== null && task.scheduled_date >= eveDateKey) ||
  ['exam_assessment', 'timed_assessment', 'vocabulary_review'].includes(task.activity_type);

/**
 * Whether a week is a rotation week for skills already held at the target. It
 * follows the calendar, not the plan, so regenerating a plan keeps the rhythm.
 */
export function isHeldSkillWeek(weekStart: Date | string) {
  const days = Math.floor(new Date(weekStart).getTime() / 86_400_000);
  // 1970-01-01 was a Thursday; +3 makes weeks start on Monday.
  return Math.floor((days + 3) / 7) % 2 === 0;
}

/**
 * Sessions each IELTS module needs this week, most urgent first. Every module is
 * planned every week so the plan builds the whole band score; modules further
 * below the target come first and a band or more short gets a second session.
 *
 * When a week has fewer sessions than modules, the last in line misses out, and
 * that is always a skill already held at the target. On held-skill weeks such a
 * skill moves ahead of the least urgent other module, so it comes back every
 * other week instead of disappearing until the exam.
 */
export function getWeeklyModuleDemand(
  readiness: any,
  targetBand = 7,
  { heldSkillWeek = false }: { heldSkillWeek?: boolean } = {}
) {
  const standing = getModuleStanding(readiness, targetBand);
  const rank = { below: 0, unscored: 1, unconfirmed: 2, confirmed: 3 } as const;
  const ordered = [...BAND_MODULES].sort(
    (a, b) =>
      rank[standing[a].status] - rank[standing[b].status] || standing[b].gap - standing[a].gap
  );
  let firstPass = ordered.map((module) => module as string);
  const held = firstPass.filter((module) => standing[module].status === 'confirmed');
  const working = firstPass.filter((module) => standing[module].status !== 'confirmed');
  if (heldSkillWeek && held.length && working.length) {
    firstPass = [...working.slice(0, -1), ...held, working.at(-1) as string];
  }
  const secondPass = ordered.filter((module) => standing[module].gap >= 1) as string[];
  return { standing, demand: [...firstPass, ...secondPass] };
}

function moduleBalanceActivity(module: string, info: ModuleStanding, targetBand: number) {
  const label = titleCase(module);
  if (info.status === 'unscored') {
    return {
      title: `${label} practice test`,
      activity_type: 'diagnostic',
      priority: 'high',
      stage_key: 'foundation',
      evidence_key: `module-diagnostic:${module}`,
      evidence: { class: 'diagnostic', observations: info.sample_count },
      reason: `More scored ${label} results are needed before the plan can judge this module, so it gets a test this week.`,
      success_criterion: 'Complete a scored attempt so the next plan can use measured evidence.',
    };
  }
  if (info.status === 'confirmed') {
    return {
      title: `${label} maintenance`,
      activity_type: 'maintenance',
      priority: 'low',
      stage_key: 'repair',
      evidence_key: `maintenance:${module}`,
      evidence: { class: 'maintenance', observations: info.sample_count },
      reason: `${label} has been at your target across ${info.sample_count} recent tests. A regular session keeps it there.`,
      success_criterion: `Complete a scored ${label} attempt and check it stays at band ${targetBand} or above.`,
    };
  }
  return {
    title: `${label} practice checkpoint`,
    activity_type: 'practice_assessment',
    priority: info.status === 'below' ? 'high' : 'medium',
    stage_key: 'integration',
    evidence_key: `module-balance:${module}`,
    evidence: { class: 'assessment', observations: info.sample_count },
    reason:
      info.status === 'below'
        ? `${label} is ${info.gap} band below your target, so it gets scored practice every week.`
        : `${label} has reached your target in ${info.sample_count} recent tests, not consistently yet. A scored attempt this week checks it.`,
    success_criterion:
      'Complete a scored attempt and review the feedback before your next attempt.',
  };
}

type BalanceState = {
  tasks: any[];
  reserved: Record<string, number>;
  placed: Set<any>;
  eveDateKey: string | null;
};

/** Sessions of a module not yet claimed by its own weekly need; other work can always give way. */
const moduleSurplus = (state: BalanceState, module: string) =>
  isIeltsModule(module)
    ? state.tasks.filter((task) => task.module === module).length - (state.reserved[module] || 0)
    : Infinity;

const canDonate = (state: BalanceState, task: any, module: string) =>
  task.module !== module &&
  !state.placed.has(task) &&
  !isFixedTask(task, state.eveDateKey) &&
  moduleSurplus(state, task.module) > 0 &&
  task.estimated_time >= 20;

/**
 * The task that gives way: an IELTS module with the most spare sessions first
 * (Grammar is kept unless nothing else can), then optional blocks, then the
 * least urgent module, then the latest day.
 */
function pickDonor(state: BalanceState, module: string, demand: string[]) {
  const urgency = (key: string) => {
    const index = demand.lastIndexOf(key);
    return index === -1 ? demand.length : index;
  };
  return state.tasks
    .filter((task) => canDonate(state, task, module))
    .sort(
      (a, b) =>
        Number(isIeltsModule(b.module)) - Number(isIeltsModule(a.module)) ||
        moduleSurplus(state, b.module) - moduleSurplus(state, a.module) ||
        Number(b.is_optional) - Number(a.is_optional) ||
        urgency(b.module) - urgency(a.module) ||
        String(b.scheduled_date).localeCompare(String(a.scheduled_date))
    )[0];
}

/** Writing keeps its official task times: Task 2 when 40 minutes fit and it is due, else Task 1. */
function writingSlot(readiness: any, donorMinutes: number, evidenceKey: string) {
  const wantsTask2 = readiness?.modules?.writing?.next_practice_task === 'Task 2';
  const minutes = wantsTask2 && donorMinutes >= 40 ? 40 : 20;
  const writingTask = minutes === 40 ? 'Task 2' : 'Task 1';
  return {
    minutes,
    title: `Writing ${writingTask} Practice Mode`,
    evidenceKey: `${evidenceKey}:writing-${minutes === 40 ? 'task-2' : 'task-1'}`,
    routing: { route: 'writing', mode: 'practice', writing_task: writingTask },
  };
}

function moduleBalanceTask(
  donor: any,
  module: string,
  info: ModuleStanding,
  { readiness, targetBand }: { readiness: any; targetBand: number }
) {
  const activity = moduleBalanceActivity(module, info, targetBand);
  const slot =
    module === 'writing'
      ? writingSlot(readiness, donor.estimated_time, activity.evidence_key)
      : {
          minutes: donor.estimated_time,
          title: activity.title,
          evidenceKey: activity.evidence_key,
          routing: { route: module, mode: 'practice' },
        };
  const blockSlot =
    String(donor.activity_key || '')
      .split(':')
      .pop() || 'primary';
  return {
    ...donor,
    ...activity,
    title: slot.title,
    module,
    evidence_key: slot.evidenceKey,
    skill_targets: [],
    completion_policy: 'verified',
    requested_mode: 'practice',
    routing: slot.routing,
    estimated_time: slot.minutes,
    activity_key: [
      'v2',
      donor.scheduled_date,
      activity.stage_key,
      module,
      slot.evidenceKey.replace(/[^a-z0-9:_-]/gi, '-'),
      blockSlot,
    ].join(':'),
  };
}

/**
 * Makes sure every IELTS module is in the week, weakest first, by swapping a task
 * of a module that has more sessions than it needs. Minutes never grow: a swapped
 * Writing task shrinks to its official Task 1 or Task 2 time.
 */
export function applyWeeklyModuleBalance(
  schedule: Record<string, any[]>,
  {
    readiness,
    targetBand = 7,
    eveDateKey = null,
    heldSkillWeek = false,
  }: {
    readiness: any;
    targetBand?: number;
    eveDateKey?: string | null;
    heldSkillWeek?: boolean;
  }
) {
  const { standing, demand } = getWeeklyModuleDemand(readiness, targetBand, { heldSkillWeek });
  const state: BalanceState = {
    tasks: Object.values(schedule).flat(),
    reserved: {},
    placed: new Set(),
    eveDateKey,
  };
  const result = { removedGrammarMinutes: 0, minutesSaved: 0 };

  demand.forEach((module) => {
    const donor = moduleSurplus(state, module) > 0 ? null : pickDonor(state, module, demand);
    if (moduleSurplus(state, module) <= 0 && !donor) return;
    if (donor) {
      const replacement = moduleBalanceTask(donor, module, standing[module], {
        readiness,
        targetBand,
      });
      const day = Object.keys(schedule).find((key) => schedule[key].includes(donor)) as string;
      schedule[day][schedule[day].indexOf(donor)] = replacement;
      state.tasks[state.tasks.indexOf(donor)] = replacement;
      state.placed.add(replacement);
      if (donor.module === 'grammar') result.removedGrammarMinutes += donor.estimated_time;
      result.minutesSaved += donor.estimated_time - replacement.estimated_time;
    }
    state.reserved[module] = (state.reserved[module] || 0) + 1;
  });

  return result;
}
