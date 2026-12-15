import { describe, expect, it } from 'vitest';
import {
  carryMissedTasks,
  findMissedTasks,
  isReturningAfterBreak,
  lightenReentryDays,
  MAX_CARRIED_TASKS,
  recoverMissedWork,
  withoutPlannedFocus,
} from '../../../supabase/functions/_shared/learningPathRecovery';

const TODAY = '2026-12-14'; // a Monday
const addDays = (key: string, days: number) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const availability = {
  days: {
    monday: 60,
    tuesday: 45,
    wednesday: 45,
    thursday: 0,
    friday: 45,
    saturday: 60,
    sunday: 0,
  },
};

let counter = 0;
const task = (date: string, overrides: Record<string, any> = {}) => {
  counter += 1;
  const module = overrides.module || 'reading';
  const evidence = overrides.evidence_key || `skill:${module}_${counter}`;
  return {
    activity_key: `v2:${date}:repair:${module}:${evidence}:primary`,
    scheduled_date: date,
    module,
    evidence_key: evidence,
    activity_type: 'targeted_drill',
    priority: 'high',
    estimated_time: 30,
    is_optional: false,
    reason: 'Original reason.',
    ...overrides,
  };
};
const byDate = (tasks: any[]) =>
  tasks.reduce((schedule: Record<string, any[]>, item) => {
    (schedule[item.scheduled_date] ||= []).push(item);
    return schedule;
  }, {});
const allTasks = (schedule: Record<string, any[]>) => Object.values(schedule).flat();

describe('missed tasks', () => {
  it('brings back unfinished important work from past days only', () => {
    const done = task(addDays(TODAY, -2), { module: 'writing' });
    const missedWriting = task(addDays(TODAY, -3), {
      module: 'writing',
      activity_type: 'practice_assessment',
    });
    const maintenance = task(addDays(TODAY, -1), {
      activity_type: 'maintenance',
      priority: 'low',
    });
    const future = task(TODAY);
    const missed = findMissedTasks({
      previousSchedule: byDate([done, missedWriting, maintenance, future]),
      completedKeys: new Set([done.activity_key]),
      today: TODAY,
    });
    expect(missed.map((item) => item.activity_key)).toEqual([missedWriting.activity_key]);
  });

  it('follows a task the learner moved to another day', () => {
    const moved = task(addDays(TODAY, -3));
    const missed = findMissedTasks({
      previousSchedule: byDate([moved]),
      activityDates: { [moved.activity_key]: addDays(TODAY, 2) },
      completedKeys: new Set(),
      today: TODAY,
    });
    expect(missed).toEqual([]);
  });

  it('never piles up: at most three, most recent first, one per focus', () => {
    const tasks = Array.from({ length: 6 }, (_, index) => task(addDays(TODAY, -1 - index)));
    tasks.push(task(addDays(TODAY, -1), { evidence_key: tasks[0].evidence_key }));
    const missed = findMissedTasks({
      previousSchedule: byDate(tasks),
      completedKeys: new Set(),
      today: TODAY,
    });
    expect(missed).toHaveLength(MAX_CARRIED_TASKS);
    expect(missed[0].scheduled_date).toBe(addDays(TODAY, -1));
    expect(new Set(missed.map((item) => item.evidence_key)).size).toBe(MAX_CARRIED_TASKS);
  });

  it('does not carry a task a second time', () => {
    const carriedBefore = task(addDays(TODAY, -1), { carried_from: addDays(TODAY, -5) });
    expect(
      findMissedTasks({
        previousSchedule: byDate([carriedBefore]),
        completedKeys: new Set(),
        today: TODAY,
      })
    ).toEqual([]);
  });
});

describe('carrying missed work into the coming days', () => {
  it('uses spare time first, one returning task per day', () => {
    const schedule = byDate([
      task(TODAY, { estimated_time: 30 }),
      task(addDays(TODAY, 1), { estimated_time: 20 }),
    ]);
    const missed = [
      task(addDays(TODAY, -2), { module: 'writing', evidence_key: 'w', estimated_time: 20 }),
      task(addDays(TODAY, -3), { module: 'speaking', evidence_key: 's', estimated_time: 20 }),
    ];
    const { carried } = carryMissedTasks(schedule, missed, { availability, today: TODAY });
    expect(carried).toHaveLength(2);
    const placed = allTasks(schedule).filter((item: any) => item.carried_from);
    expect(placed.map((item: any) => item.scheduled_date)).toEqual([TODAY, addDays(TODAY, 1)]);
    placed.forEach((item: any) => {
      expect(item.activity_key).toMatch(new RegExp(`^v2:${item.scheduled_date}:.*:catch-up$`));
      expect(item.reason).toMatch(/^Missed on an earlier day/);
    });
  });

  it('swaps out a lower-priority task instead of overfilling a full day', () => {
    const optional = task(TODAY, { priority: 'low', is_optional: true, estimated_time: 30 });
    const schedule = byDate([task(TODAY, { estimated_time: 30 }), optional]);
    const tuesday = addDays(TODAY, 1);
    schedule[tuesday] = [task(tuesday, { estimated_time: 45 })];
    const missed = [task(addDays(TODAY, -1), { module: 'writing', estimated_time: 30 })];
    carryMissedTasks(schedule, missed, { availability, today: TODAY });
    expect(schedule[TODAY].map((item: any) => item.module)).toEqual(['reading', 'writing']);
    Object.entries(schedule).forEach(([date, tasks]) => {
      const minutes = (tasks as any[]).reduce(
        (total: number, item: any) => total + item.estimated_time,
        0
      );
      const day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
        new Date(`${date}T00:00:00Z`).getUTCDay()
      ];
      expect(minutes).toBeLessThanOrEqual((availability.days as any)[day]);
    });
  });

  it('never replaces a finished task or an Exam Mode attempt', () => {
    const finished = task(TODAY, { priority: 'low', estimated_time: 60 });
    const exam = task(addDays(TODAY, 1), {
      activity_type: 'exam_assessment',
      priority: 'low',
      estimated_time: 45,
    });
    const schedule = byDate([finished, exam]);
    schedule[addDays(TODAY, 2)] = [];
    const { carried } = carryMissedTasks(schedule, [task(addDays(TODAY, -1))], {
      availability,
      today: TODAY,
      completedKeys: new Set([finished.activity_key]),
    });
    expect(allTasks(schedule)).toContain(finished);
    expect(allTasks(schedule)).toContain(exam);
    expect(carried).toHaveLength(1);
    expect(allTasks(schedule).find((item: any) => item.carried_from)?.scheduled_date).toBe(
      addDays(TODAY, 2)
    );
  });
});

describe('coming back after a break', () => {
  it('counts a week with nothing finished as a break', () => {
    const previousStartDate = addDays(TODAY, -9);
    expect(
      isReturningAfterBreak({ lastCompletedDate: null, previousStartDate, today: TODAY })
    ).toBe(true);
    expect(
      isReturningAfterBreak({
        lastCompletedDate: addDays(TODAY, -8),
        previousStartDate,
        today: TODAY,
      })
    ).toBe(true);
    expect(
      isReturningAfterBreak({
        lastCompletedDate: addDays(TODAY, -3),
        previousStartDate,
        today: TODAY,
      })
    ).toBe(false);
  });

  it('does not call a plan younger than a week a break', () => {
    expect(
      isReturningAfterBreak({
        lastCompletedDate: null,
        previousStartDate: addDays(TODAY, -3),
        today: TODAY,
      })
    ).toBe(false);
  });

  it('keeps one short session on each of the first two study days', () => {
    const schedule = byDate([
      task(TODAY, { priority: 'medium', estimated_time: 30 }),
      task(TODAY, { priority: 'high', estimated_time: 45 }),
      task(addDays(TODAY, 1), { module: 'writing', estimated_time: 40 }),
      task(addDays(TODAY, 1), { priority: 'low', is_optional: true }),
      task(addDays(TODAY, 2), { estimated_time: 30 }),
      task(addDays(TODAY, 2), { estimated_time: 20, is_optional: true }),
    ]);
    const lightDates = lightenReentryDays(schedule, { availability, today: TODAY });
    expect(lightDates).toEqual([TODAY, addDays(TODAY, 1)]);
    expect(schedule[TODAY]).toHaveLength(1);
    expect(schedule[TODAY][0].estimated_time).toBe(30);
    expect(schedule[addDays(TODAY, 1)]).toEqual([
      expect.objectContaining({ module: 'writing', estimated_time: 40 }),
    ]);
    expect(schedule[addDays(TODAY, 2)]).toHaveLength(2);
  });
});

describe('recovering a missed week end to end', () => {
  it('brings the most important work back on light days and reports it', () => {
    const lastWeek = [
      task(addDays(TODAY, -7), { module: 'writing', activity_type: 'practice_assessment' }),
      task(addDays(TODAY, -5), { module: 'speaking', activity_type: 'practice_assessment' }),
      task(addDays(TODAY, -4)),
      task(addDays(TODAY, -3), { activity_type: 'maintenance', priority: 'low' }),
    ];
    const fresh = byDate([
      task(TODAY, { module: 'listening', priority: 'medium' }),
      task(TODAY, { module: 'listening', priority: 'low', is_optional: true }),
      task(addDays(TODAY, 1), { priority: 'medium' }),
      task(addDays(TODAY, 2), { priority: 'medium' }),
    ]);
    const { schedule, recovery } = recoverMissedWork({
      schedule: fresh,
      previousSchedule: byDate(lastWeek),
      completedKeys: new Set(),
      lastCompletedDate: null,
      previousStartDate: addDays(TODAY, -7),
      availability,
      today: TODAY,
    });
    expect(recovery).toEqual({
      missed_count: 3,
      carried_count: 3,
      returning_after_break: true,
      light_dates: [TODAY, addDays(TODAY, 1)],
    });
    expect(schedule[TODAY]).toHaveLength(1);
    expect(schedule[TODAY][0].carried_from).toBeTruthy();
  });
});

describe('recovering missed work when new results rebuild the plan', () => {
  const missedDrill = () =>
    task(addDays(TODAY, -2), { module: 'reading', evidence_key: 'skill:headings' });
  const missedMock = () =>
    task(addDays(TODAY, -1), { module: 'writing', activity_type: 'practice_assessment' });

  it('skips a missed task whose focus the new plan already holds', () => {
    const drill = missedDrill();
    const mock = missedMock();
    const fresh = byDate([task(TODAY, { module: 'reading', evidence_key: 'skill:headings' })]);
    expect(withoutPlannedFocus([drill, mock], fresh)).toEqual([mock]);
  });

  it('brings back missed work the rebuilt plan does not cover, and says so', () => {
    const previous = byDate([missedDrill(), missedMock()]);
    const fresh = byDate([
      task(TODAY, { module: 'reading', evidence_key: 'skill:headings', priority: 'medium' }),
      task(addDays(TODAY, 1), { module: 'listening', priority: 'medium' }),
    ]);
    const { schedule, recovery } = recoverMissedWork({
      schedule: fresh,
      previousSchedule: previous,
      completedKeys: new Set(),
      lastCompletedDate: addDays(TODAY, -3),
      previousStartDate: addDays(TODAY, -3),
      availability,
      today: TODAY,
      replanned: true,
    });
    expect(recovery).toMatchObject({ missed_count: 1, carried_count: 1 });
    const carried = allTasks(schedule).filter((item) => item.carried_from);
    expect(carried).toHaveLength(1);
    expect(carried[0].module).toBe('writing');
  });

  it('a roll still carries everything it found', () => {
    const { recovery } = recoverMissedWork({
      schedule: byDate([
        task(TODAY, { module: 'reading', evidence_key: 'skill:headings', priority: 'medium' }),
      ]),
      previousSchedule: byDate([missedDrill(), missedMock()]),
      completedKeys: new Set(),
      lastCompletedDate: addDays(TODAY, -3),
      previousStartDate: addDays(TODAY, -3),
      availability,
      today: TODAY,
    });
    expect(recovery.missed_count).toBe(2);
  });
});

describe('recoveryMessage', () => {
  it('welcomes a returning learner and names the work that came back', async () => {
    const { recoveryMessage } =
      await import('../../../supabase/functions/_shared/learningPathRecovery');
    expect(recoveryMessage({ returning_after_break: true, carried_count: 2 })).toBe(
      'Welcome back. The next two study days are lighter, and 2 missed sessions from last week are back in the plan.'
    );
    expect(recoveryMessage({ returning_after_break: true, carried_count: 0 })).toBe(
      'Welcome back. The next two study days are lighter so you can restart without a backlog.'
    );
  });

  it('says where missed sessions went, and nothing when nothing moved', async () => {
    const { recoveryMessage } =
      await import('../../../supabase/functions/_shared/learningPathRecovery');
    expect(recoveryMessage({ carried_count: 1 })).toBe(
      '1 missed session moved into the coming days so it still gets done.'
    );
    expect(recoveryMessage({ carried_count: 0 })).toBeNull();
    expect(recoveryMessage(null)).toBeNull();
  });
});
