import { describe, expect, it } from 'vitest';
import {
  resolveTimeSpent,
  withStoredTimeSpent,
} from '@/components/results/test-results-modal/resultStats';

describe('time spent on a reopened result', () => {
  it('uses the time saved with a server-graded session', () => {
    const serverResult = { bandScore: 2, correctAnswers: 2 };
    const session = {
      actual_duration_seconds: 1044,
      content_data: { timeMetrics: { totalTimeSpent: 1044 } },
    };

    expect(resolveTimeSpent(withStoredTimeSpent(serverResult, session))).toBe(1044);
  });

  it('uses the duration column when an older session saved no time metrics', () => {
    const session = { actual_duration_seconds: 48, content_data: {} };

    expect(resolveTimeSpent(withStoredTimeSpent({ bandScore: 1 }, session))).toBe(48);
  });

  it('keeps a time the result already carries', () => {
    const results = { timeMetrics: { totalTimeSpent: 300, avgTimePerQuestion: 20 } };
    const session = { actual_duration_seconds: 999, content_data: {} };

    expect(withStoredTimeSpent(results, session).timeMetrics).toEqual({
      totalTimeSpent: 300,
      avgTimePerQuestion: 20,
    });
  });

  it('leaves the time empty when nothing was saved', () => {
    expect(
      resolveTimeSpent(withStoredTimeSpent({ bandScore: 5 }, { content_data: {} }))
    ).toBeNull();
  });
});
