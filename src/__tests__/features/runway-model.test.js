import { describe, expect, it } from 'vitest';
import {
  buildRunway,
  findNextByDate,
  heldSkills,
} from '@/features/learning/components/dashboard/runwayModel';

const day = (dateKey, tasks = [], extra = {}) => ({
  dateKey,
  date: new Date(`${dateKey}T12:00:00`),
  tasks,
  ...extra,
});
const task = (key, extra = {}) => ({
  activity_key: key,
  module: 'listening',
  estimated_time: 40,
  ...extra,
});

describe('study plan runway', () => {
  const planDays = [
    day('2026-12-08'),
    day('2026-12-09', [task('a')]),
    day('2026-12-12', [task('b', { module: 'reading', is_completed: true })]),
    day('2026-12-16', [task('c', { is_optional: true }), task('d')]),
  ];

  it('spans today to the exam and counts only unfinished main sessions', () => {
    const runway = buildRunway({ planDays, phases: [], daysLeft: 64 });
    expect(runway.span).toBe(64);
    expect(runway.hasExam).toBe(true);
    expect(runway.sessions.map((s) => s.task.activity_key)).toEqual(['a', 'b', 'd']);
    expect(runway.sessionsLeft).toBe(2);
    expect(runway.minutesLeft).toBe(80);
    expect(runway.sessions.find((s) => s.task.activity_key === 'a').thisWeek).toBe(true);
    expect(runway.sessions.find((s) => s.task.activity_key === 'd').thisWeek).toBe(false);
  });

  it('says where the plan stops instead of inventing sessions up to the exam', () => {
    const runway = buildRunway({ planDays, phases: [], daysLeft: 64 });
    expect(runway.planEnd).toBe(9);
    expect(runway.plannedUntilExam).toBe(false);
  });

  it('falls back to the plan length without an exam date, or once it has passed', () => {
    expect(buildRunway({ planDays, phases: [], daysLeft: null }).hasExam).toBe(false);
    expect(buildRunway({ planDays, phases: [], daysLeft: 10, examDatePassed: true }).span).toBe(9);
  });

  it('places unfinished dated stages and reports completed ones', () => {
    const phases = [
      { key: 'foundation', shortName: 'Build foundations', status: 'Completed' },
      {
        key: 'repair',
        shortName: 'Repair priority skills',
        status: 'In Progress',
        start_date: '2026-12-01',
        end_date: '2027-01-13',
      },
      { key: 'timed', shortName: 'Timed practice', status: 'Planned' },
    ];
    const runway = buildRunway({ planDays, phases, daysLeft: 64 });
    expect(runway.completedStages).toBe(1);
    expect(runway.lastCompletedStage).toBe('Build foundations');
    expect(runway.stages).toEqual([
      expect.objectContaining({ key: 'repair', current: true, start: 0, end: 37 }),
    ]);
  });

  it('treats the first unfinished session by date as next', () => {
    expect(findNextByDate(planDays)?.activity_key).toBe('a');
    expect(findNextByDate([day('2026-12-08', [task('x', { is_completed: true })])])).toBeNull();
  });
});

describe('heldSkills', () => {
  const at = (median, count, low) => ({ median, sample_count: count, observed_range: [low, 8] });
  it('marks a skill held only when it stays at the target across three tests', () => {
    const held = heldSkills(
      {
        modules: {
          writing: at(7, 22, 6.5),
          reading: at(7, 2, 7),
          listening: at(7.5, 5, 6),
          speaking: at(6.5, 5, 6),
        },
      },
      7
    );
    expect(held).toEqual({ writing: 7 });
  });
});
