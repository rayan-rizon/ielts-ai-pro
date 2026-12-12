import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getExtraPracticeTask,
  getMoveNote,
  getRecoveryAttention,
  getStudyTimeSuggestion,
} from '@/features/learning/components/dashboard/planFlexibility';
import { getMoveBlock } from '@/features/learning/components/dashboard/studyPlanModel';

const TODAY = '2026-12-14'; // Monday
const availability = {
  days: {
    monday: 45,
    tuesday: 45,
    wednesday: 45,
    thursday: 45,
    friday: 45,
    saturday: 60,
    sunday: 0,
  },
};
const task = { id: 'move-me', estimated_time: 40 };
const day = (dateKey, tasks = [], extra = {}) => ({ dateKey, tasks, ...extra });

describe('moving a task', () => {
  it('allows a rest day or a longer day, and only notes it', () => {
    const days = [day('2026-12-15', [{ id: 'a', estimated_time: 30 }])];
    expect(getMoveBlock({ task, dateKey: '2026-12-20', days, todayKey: TODAY })).toBeNull();
    expect(getMoveNote({ task, dateKey: '2026-12-20', days, availability })).toBe(
      'Rest day · 40 min'
    );
    expect(getMoveBlock({ task, dateKey: '2026-12-15', days, todayKey: TODAY })).toBeNull();
    expect(getMoveNote({ task, dateKey: '2026-12-15', days, availability })).toBe(
      '70 min, more than your usual 45'
    );
    expect(getMoveNote({ task, dateKey: '2026-12-16', days, availability })).toBeNull();
  });

  it('still refuses past days, the exam day and a day already holding four hours', () => {
    const days = [
      day('2026-12-16', [], { isExamDay: true }),
      day('2026-12-17', [{ id: 'big', estimated_time: 210 }]),
    ];
    expect(getMoveBlock({ task, dateKey: '2026-12-13', days, todayKey: TODAY })).toBe(
      'Outside the next 30 days'
    );
    expect(getMoveBlock({ task, dateKey: '2026-12-16', days, todayKey: TODAY })).toBe('Exam day');
    expect(getMoveBlock({ task, dateKey: '2026-12-17', days, todayKey: TODAY })).toBe(
      'Day holds 4 hours already'
    );
  });
});

describe('practising more today', () => {
  const later = { id: 'later', title: 'Writing Task 1', is_completed: false };
  it('offers the next session once today is done', () => {
    const days = [
      day(TODAY, [{ id: 'done', is_completed: true }]),
      day('2026-12-15', []),
      day('2026-12-16', [later]),
    ];
    expect(getExtraPracticeTask({ days, todayKey: TODAY })).toBe(later);
  });

  it('offers it on a rest day with nothing planned', () => {
    expect(
      getExtraPracticeTask({ days: [day(TODAY), day('2026-12-15', [later])], todayKey: TODAY })
    ).toBe(later);
  });

  it('waits while today still has work, and skips the exam day', () => {
    expect(
      getExtraPracticeTask({
        days: [day(TODAY, [{ id: 'open', is_completed: false }]), day('2026-12-15', [later])],
        todayKey: TODAY,
      })
    ).toBeNull();
    expect(
      getExtraPracticeTask({
        days: [day(TODAY), day('2026-12-15', [later], { isExamDay: true })],
        todayKey: TODAY,
      })
    ).toBeNull();
  });
});

describe('after missed days', () => {
  it('says welcome back in the server’s words after a break', () => {
    expect(
      getRecoveryAttention({
        recovery: { returning_after_break: true, carried_count: 2 },
        why_plan_changed: 'Welcome back. The next two study days are lighter.',
      })
    ).toMatchObject({
      kind: 'recovery',
      tone: 'info',
      title: 'Welcome back',
      detail: 'Welcome back. The next two study days are lighter.',
    });
  });

  it('names moved sessions, and stays quiet when nothing changed', () => {
    expect(getRecoveryAttention({ recovery: { carried_count: 1 } })?.title).toBe(
      '1 missed session moved forward'
    );
    expect(getRecoveryAttention({ recovery: { carried_count: 0 } })).toBeNull();
    expect(getRecoveryAttention({})).toBeNull();
  });
});

describe('suggesting a better study time', () => {
  const weekly = 45 * 5 + 60; // 285

  it('suggests more time after two weeks well above the plan', () => {
    const suggestion = getStudyTimeSuggestion({
      weeks: [{ minutes: 100 }, { minutes: 400 }, { minutes: 420 }],
      availability,
      todayKey: TODAY,
    });
    expect(suggestion).toMatchObject({ kind: 'study_time', action: 'customize' });
    expect(suggestion.detail).toContain(`against ${weekly} planned`);
  });

  it('does not react to a single busy week', () => {
    expect(
      getStudyTimeSuggestion({
        weeks: [{ minutes: 100 }, { minutes: 500 }],
        availability,
        todayKey: TODAY,
      })
    ).toBeNull();
  });

  it('suggests other days when most planned days went unused while still practising', () => {
    const log = { '2026-12-10': { count: 1, minutes: 30 } };
    expect(getStudyTimeSuggestion({ weeks: [], log, availability, todayKey: TODAY })).toMatchObject(
      {
        title: 'Your study days may not fit your week',
      }
    );
  });

  it('leaves a learner who stopped completely to the inactivity alert', () => {
    expect(
      getStudyTimeSuggestion({ weeks: [], log: {}, availability, todayKey: TODAY })
    ).toBeNull();
  });
});

describe('reschedule migration', () => {
  const sql = readFileSync(
    resolve(
      process.cwd(),
      'supabase/migrations/20261209121905_flexible_learning_path_reschedule.sql'
    ),
    'utf8'
  );

  it('allows rest days and longer days but keeps the 30-day window and a 4-hour day limit', () => {
    expect(sql).not.toContain('That is a rest day');
    expect(sql).not.toContain('exceed the selected daily availability');
    expect(sql).toContain('v_day_limit constant integer := 240');
    expect(sql).toContain('current_date + 30');
    expect(sql).toContain('public.get_my_public_user_id()');
    expect(sql).toContain(
      'grant execute on function public.reschedule_learning_path_activity(uuid, date) to authenticated'
    );
  });
});

describe('reschedule day limit counts only the current plan', () => {
  const sql = readFileSync(
    resolve(process.cwd(), 'supabase/migrations/20261212023930_reschedule_counts_current_plan.sql'),
    'utf8'
  );

  it("keeps the limits and ignores older plans' unfinished rows", () => {
    expect(sql).toContain('v_day_limit constant integer := 240');
    expect(sql).toContain('current_date + 30');
    expect(sql).toContain('other.learning_path_id is not distinct from v_path_id');
    expect(sql).toContain(
      'grant execute on function public.reschedule_learning_path_activity(uuid, date) to authenticated'
    );
  });
});
