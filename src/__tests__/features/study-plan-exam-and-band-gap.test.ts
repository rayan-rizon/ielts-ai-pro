import { describe, expect, it } from 'vitest';
import {
  buildPlanSchedule,
  buildRoadmap,
  getAllocation,
  getAverageBandGap,
  getModuleStanding,
  LEARNING_PATH_GENERATOR_VERSION,
  normalizeStudyAvailability,
  recommendAssessmentMode,
} from '../../../supabase/functions/_shared/learningPathV2';
import {
  getWeeklyModuleDemand,
  isHeldSkillWeek,
} from '../../../supabase/functions/_shared/learningPathModuleBalance';

const TODAY = '2026-11-23';
const addDays = (key: string, days: number) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const MODULES = ['reading', 'writing', 'listening', 'speaking'];

const availability = normalizeStudyAvailability({
  timezone: 'UTC',
  days: { monday: 60, tuesday: 60, wednesday: 60, thursday: 60, friday: 60, saturday: 90 },
});
const skill = (code: string, module: string, mastery: number) => ({
  skill_code: code,
  module,
  mastery,
  observations: 12,
  confidence: 0.7,
});
const weak = {
  measured_priorities: [
    skill('reading_matching_features', 'reading', 0.35),
    skill('listening_gap_fill', 'listening', 0.4),
    skill('writing_task_response', 'writing', 0.4),
  ],
  due_reviews: [],
  early_signals: [],
  maintenance: [],
  criterion_signals: [],
};
const strong = {
  measured_priorities: [],
  due_reviews: [],
  early_signals: [],
  maintenance: [
    skill('reading_tfng', 'reading', 0.85),
    skill('listening_gap_fill', 'listening', 0.88),
  ],
  criterion_signals: [],
};
const readinessAt = (median: number | null, count = 3) => ({
  missing_diagnostics: median === null ? MODULES : [],
  modules: Object.fromEntries(
    MODULES.map((module) => [
      module,
      { sample_count: median === null ? 0 : count, median, latest_exam_score: null },
    ])
  ),
});

const planFor = (daysToExam: number, median: number | null, target = 7, evidence: any = weak) =>
  buildPlanSchedule({
    availability,
    evidence,
    readiness: readinessAt(median),
    testDate: addDays(TODAY, daysToExam),
    targetBand: target,
    now: TODAY,
  });
const minutesBy = (result: any, type: string) =>
  Object.values(result.schedule as Record<string, any[]>)
    .flat()
    .filter((task) => task.activity_type === type)
    .reduce((total, task) => total + task.estimated_time, 0);
const allTasks = (result: any) => Object.values(result.schedule as Record<string, any[]>).flat();

describe('exam two weeks away', () => {
  it('plans exactly up to the day before the exam', () => {
    const result = planFor(14, 5.5);
    expect(result.horizon_days).toBe(14);
    expect(allTasks(result).every((task) => task.scheduled_date < addDays(TODAY, 14))).toBe(true);
  });

  it('keeps a learner more than a band short on repair, not a wall of Exam Mode', () => {
    const lowBand = planFor(14, 5.5);
    const atTarget = planFor(14, 7, 7, strong);
    expect(minutesBy(lowBand, 'targeted_drill')).toBeGreaterThan(
      minutesBy(lowBand, 'exam_assessment')
    );
    expect(minutesBy(lowBand, 'exam_assessment')).toBeLessThan(
      minutesBy(atTarget, 'exam_assessment')
    );
  });

  it('does not run no-hints Exam Mode on a far-below module until the final week', () => {
    const early = allTasks(planFor(14, 5.5)).filter(
      (task) => task.scheduled_date < addDays(TODAY, 7) && task.activity_type === 'exam_assessment'
    );
    expect(early).toEqual([]);
  });

  it('still rehearses exam pacing in the final week', () => {
    const late = allTasks(planFor(14, 5.5)).filter(
      (task) => task.scheduled_date >= addDays(TODAY, 7) && task.activity_type === 'exam_assessment'
    );
    expect(late.length).toBeGreaterThan(0);
  });

  it('uses Exam Mode freely for a learner within a band of the target', () => {
    expect(recommendAssessmentMode({ sample_count: 3, median: 6.5 }, 7, 10).mode).toBe('exam');
    expect(recommendAssessmentMode({ sample_count: 3, median: 5.5 }, 7, 10).mode).toBe('practice');
    expect(recommendAssessmentMode({ sample_count: 3, median: 5.5 }, 7, 5).mode).toBe('exam');
    expect(recommendAssessmentMode({ sample_count: 1, median: 6.5 }, 7, 5).mode).toBe('practice');
  });
});

describe('band gap shapes the plan', () => {
  it('shifts minutes from assessment to repair when the gap is a band or more', () => {
    const near = getAllocation(14, 0.5);
    const far = getAllocation(14, 1.5);
    expect(far.measured_priority).toBeGreaterThan(near.measured_priority);
    expect(far.assessment).toBeLessThan(near.assessment);
    expect(Object.values(far).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('measures the gap only from scored modules', () => {
    expect(getAverageBandGap(readinessAt(null), 7)).toBe(0);
    expect(getAverageBandGap(readinessAt(5.5), 7)).toBe(1.5);
    expect(getAverageBandGap(readinessAt(7.5), 7)).toBe(0);
  });

  it('lets maintenance in when other categories have no evidence', () => {
    expect(minutesBy(planFor(14, 7, 7, strong), 'maintenance')).toBeGreaterThan(0);
  });
});

describe('the day before the exam', () => {
  it('is a short recap with no full Exam Mode attempt', () => {
    const result = planFor(1, 5.5);
    const tasks = allTasks(result);
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.some((task) => task.activity_type === 'exam_assessment')).toBe(false);
    expect(tasks.reduce((total, task) => total + task.estimated_time, 0)).toBeLessThanOrEqual(30);
  });

  it('stays light on exam day too', () => {
    const tasks = allTasks(planFor(0, 7, 7, strong));
    expect(tasks.some((task) => task.activity_type === 'exam_assessment')).toBe(false);
  });
});

describe('roadmap against the exam date and band', () => {
  const stages = (roadmap: any[]) => roadmap.map((phase) => phase.key);

  it('treats an exam today as a dated exam, not a 12-week journey', () => {
    const roadmap = buildRoadmap(TODAY, TODAY);
    expect(stages(roadmap)).toEqual(['readiness']);
    expect(roadmap[0].end_date).toBe(TODAY);
  });

  it('keeps focused practice in a two-week roadmap for a learner far below target', () => {
    const roadmap = buildRoadmap(addDays(TODAY, 14), TODAY, {
      targetBand: 7,
      readiness: readinessAt(5.5),
    });
    expect(stages(roadmap)).toEqual(['repair', 'readiness']);
    expect(roadmap.at(-1)!.end_date).toBe(addDays(TODAY, 14));
  });

  it('keeps get-clear-results when there are no scored tests yet', () => {
    const roadmap = buildRoadmap(addDays(TODAY, 14), TODAY, {
      targetBand: 7,
      readiness: readinessAt(null),
    });
    expect(stages(roadmap)[0]).toBe('foundation');
  });

  it('still jumps to timed integration for a learner near the target', () => {
    const roadmap = buildRoadmap(addDays(TODAY, 14), TODAY, {
      targetBand: 7,
      readiness: readinessAt(6.5),
    });
    expect(stages(roadmap)).toEqual(['integration', 'readiness']);
  });

  it('is unchanged without context', () => {
    expect(stages(buildRoadmap(addDays(TODAY, 14), TODAY))).toEqual(['integration', 'readiness']);
    expect(stages(buildRoadmap(addDays(TODAY, 3), TODAY))).toEqual(['readiness']);
  });
});

describe('every module is planned every week, weakest first', () => {
  const moduleAt = (median: number | null, count: number, range: [number, number] | null) => ({
    sample_count: count,
    sufficient: count >= 2,
    median,
    observed_range: range,
    latest_exam_score: null,
  });
  // Shaped like the real account: Reading/Listening drills fill the measured
  // slots, and Writing/Speaking only have band scores.
  const readingListeningOnly = {
    measured_priorities: [
      skill('reading_matching_headings', 'reading', 0.4),
      skill('reading_tfng', 'reading', 0.5),
      skill('listening_map_labelling', 'listening', 0.45),
    ],
    due_reviews: [skill('reading_summary_completion', 'reading', 0.6)],
    early_signals: [],
    maintenance: [],
    criterion_signals: [],
  };
  const readiness = (speaking: any) => ({
    missing_diagnostics: [],
    modules: {
      reading: moduleAt(6, 6, [5.5, 6.5]),
      listening: moduleAt(6, 5, [5.5, 6.5]),
      writing: moduleAt(6, 3, [5.5, 6]),
      speaking,
    },
  });
  const plan = (speaking: any, days = availability, evidence: any = readingListeningOnly) =>
    buildPlanSchedule({
      availability: days,
      evidence,
      readiness: readiness(speaking),
      testDate: addDays(TODAY, 60),
      targetBand: 7,
      now: TODAY,
    });
  const weeks = (result: any) =>
    [0, 7, 14, 21].map((start) =>
      allTasks(result).filter(
        (task: any) =>
          task.scheduled_date >= addDays(TODAY, start) &&
          task.scheduled_date < addDays(TODAY, start + 7)
      )
    );
  const count = (tasks: any[], module: string) => tasks.filter((t) => t.module === module).length;

  it('gives every module scored work in every full week', () => {
    const result = plan(moduleAt(6.5, 3, [6, 6.5]));
    weeks(result).forEach((week) => {
      MODULES.forEach((module) => expect(count(week, module)).toBeGreaterThanOrEqual(1));
    });
  });

  it('gives a module a band or more short at least two sessions a week', () => {
    weeks(plan(moduleAt(6.5, 3, [6, 6.5]))).forEach((week) => {
      expect(count(week, 'writing')).toBeGreaterThanOrEqual(2);
      expect(count(week, 'reading')).toBeGreaterThanOrEqual(2);
      expect(count(week, 'listening')).toBeGreaterThanOrEqual(2);
      expect(count(week, 'speaking')).toBeGreaterThanOrEqual(1);
    });
  });

  it('does not trust a target score seen in only two tests', () => {
    const week = weeks(plan(moduleAt(7.5, 2, [7, 8])))[0];
    const speaking = week.filter((task: any) => task.module === 'speaking');
    expect(speaking.length).toBeGreaterThanOrEqual(1);
    expect(speaking.every((task: any) => task.activity_type !== 'maintenance')).toBe(true);
  });

  it('does not trust a target median when a recent test fell well short', () => {
    const week = weeks(plan(moduleAt(7, 4, [6, 7.5])))[0];
    const speaking = week.filter((task: any) => task.module === 'speaking');
    expect(speaking.length).toBeGreaterThanOrEqual(1);
    expect(speaking.every((task: any) => task.activity_type !== 'maintenance')).toBe(true);
  });

  it('keeps a confirmed strong module in the week, but lighter than the weak ones', () => {
    weeks(plan(moduleAt(7.5, 5, [7, 8]))).forEach((week) => {
      expect(count(week, 'speaking')).toBeGreaterThanOrEqual(1);
      expect(count(week, 'speaking')).toBeLessThan(count(week, 'writing'));
    });
  });

  it('brings a held skill back every other week when there are fewer sessions than skills', () => {
    const threeDays = normalizeStudyAvailability({
      timezone: 'UTC',
      days: { monday: 40, wednesday: 40, saturday: 40 },
    });
    const held = weeks(plan(moduleAt(7.5, 5, [7, 8]), threeDays)).map((week) =>
      count(week, 'speaking')
    );
    // Some weeks have no room for it, but it is never gone two weeks running.
    expect(held.filter(Boolean).length).toBeGreaterThanOrEqual(2);
    held.slice(1).forEach((sessions, index) => {
      expect(sessions + held[index]).toBeGreaterThanOrEqual(1);
    });
  });

  it('never plans more minutes on a day than the learner has', () => {
    const result = plan(moduleAt(6.5, 3, [6, 6.5]));
    const byDate: Record<string, number> = {};
    allTasks(result).forEach((task: any) => {
      byDate[task.scheduled_date] = (byDate[task.scheduled_date] || 0) + task.estimated_time;
    });
    Object.entries(byDate).forEach(([date, minutes]) => {
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      const day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
        weekday
      ];
      expect(minutes).toBeLessThanOrEqual((availability.days as any)[day]);
    });
  });

  it('fits Writing Task 1 into short study days instead of dropping Writing', () => {
    const short = normalizeStudyAvailability({
      timezone: 'UTC',
      days: { monday: 30, tuesday: 30, wednesday: 30, thursday: 30, friday: 30, saturday: 30 },
    });
    const writing = weeks(plan(moduleAt(6.5, 3, [6, 6.5]), short))[0].filter(
      (task: any) => task.module === 'writing'
    );
    expect(writing.length).toBeGreaterThanOrEqual(1);
    writing.forEach((task: any) => {
      expect(task.routing.writing_task).toBe('Task 1');
      expect(task.estimated_time).toBe(20);
    });
  });

  it('keeps activity keys unique and in the v2 format', () => {
    const keys = allTasks(plan(moduleAt(6.5, 3, [6, 6.5]))).map((task: any) => task.activity_key);
    expect(new Set(keys).size).toBe(keys.length);
    keys.forEach((key: string) => expect(key).toMatch(/^v2:\d{4}-\d{2}-\d{2}:/));
  });

  it('leaves the eve-of-test recap alone', () => {
    const result = buildPlanSchedule({
      availability,
      evidence: readingListeningOnly,
      readiness: readiness(moduleAt(6.5, 3, [6, 6.5])),
      testDate: addDays(TODAY, 3),
      targetBand: 7,
      now: TODAY,
    });
    allTasks(result)
      .filter((task: any) => task.scheduled_date >= addDays(TODAY, 2))
      .forEach((task: any) => expect(task.reason).toMatch(/tomorrow or today/));
  });
});

describe('held-skill weeks', () => {
  it('alternates by calendar week, Monday to Sunday', () => {
    const monday = isHeldSkillWeek('2026-11-23');
    expect(isHeldSkillWeek('2026-11-29')).toBe(monday);
    expect(isHeldSkillWeek('2026-11-30')).toBe(!monday);
    expect(isHeldSkillWeek('2026-12-07')).toBe(monday);
  });

  it('moves a held skill ahead of the least urgent working skill on its week', () => {
    const readiness = {
      missing_diagnostics: [],
      modules: {
        reading: { median: 6, sample_count: 5, observed_range: [5.5, 6.5] },
        listening: { median: 6.5, sample_count: 5, observed_range: [6, 7] },
        speaking: { median: 6.5, sample_count: 5, observed_range: [6, 7] },
        writing: { median: 7, sample_count: 22, observed_range: [6.5, 8] },
      },
    };
    const usual = getWeeklyModuleDemand(readiness, 7).demand;
    const rotated = getWeeklyModuleDemand(readiness, 7, { heldSkillWeek: true }).demand;
    expect(usual.indexOf('writing')).toBe(3);
    expect(rotated.indexOf('writing')).toBe(2);
  });
});

describe('module standing', () => {
  const at = (median: number | null, count: number, range: [number, number] | null) => ({
    missing_diagnostics: count >= 2 ? [] : ['speaking'],
    modules: { speaking: { median, sample_count: count, observed_range: range } },
  });
  it('separates below, unconfirmed, confirmed and unscored modules', () => {
    expect(getModuleStanding(at(6.5, 3, [6, 7]), 7).speaking.status).toBe('below');
    expect(getModuleStanding(at(6.5, 3, [6, 7]), 7).speaking.gap).toBe(0.5);
    expect(getModuleStanding(at(8, 1, [8, 8]), 7).speaking.status).toBe('unscored');
    expect(getModuleStanding(at(7.5, 2, [7, 8]), 7).speaking.status).toBe('unconfirmed');
    expect(getModuleStanding(at(7, 4, [6, 7.5]), 7).speaking.status).toBe('unconfirmed');
    expect(getModuleStanding(at(7.5, 3, [6.5, 8]), 7).speaking.status).toBe('confirmed');
  });
});

it('bumps the generator version for module balance and missed-work recovery', () => {
  expect(LEARNING_PATH_GENERATOR_VERSION).toBe('2.7.0');
});
