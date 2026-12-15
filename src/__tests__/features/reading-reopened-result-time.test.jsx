import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  initialize: vi.fn(),
  user: { id: 'learner-1', settings: {} },
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/reading-test/done-session', search: '?view-results=true' }),
}));
vi.mock('@/features/testing/paired/PairedContext', () => ({ usePairedTest: () => null }));
vi.mock('@/features/testing/reading/components/ReadingTest/context/ReadingTestContext', () => {
  const dispatch = vi.fn();
  const controls = { dispatch, getLatestState: () => ({ answers: {}, timeRemaining: 0 }) };
  return { useReadingTestDispatch: () => controls, useReadingTestState: () => ({ answers: {} }) };
});
vi.mock('@/lib/testInitializer', () => ({
  initializeTest: mocks.initialize,
  createTestSession: vi.fn(),
  getObjectiveStartErrorMessage: (error) => error.message,
  ObjectiveTestQuotaError: class extends Error {},
}));
vi.mock('@/features/testing/shared/services/TestSession', () => ({ TestSession: {} }));
vi.mock('@/features/testing/shared/services/objectiveTests', () => ({
  objectiveRequest: vi.fn(),
  serverScoringEnabled: () => true,
}));
vi.mock('@/hooks/useTestNavigation', () => ({ useTestNavigation: () => ({}) }));
vi.mock('@/services/adaptiveLearningService', () => ({ refreshLearningPathAfterTest: vi.fn() }));
vi.mock('@/lib/queryClient', () => ({
  invalidateLearnerPracticeQueries: vi.fn(),
  queryClient: { invalidateQueries: vi.fn() },
}));
vi.mock('@/lib/tracking', () => ({ trackAppEvent: vi.fn() }));
vi.mock('@/lib/apiCache', () => ({ removeFromCache: vi.fn() }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ in: async () => ({ data: [] }) }) }),
  },
}));

import { useReadingTestLogic } from '@/features/testing/reading/components/ReadingTest/hooks/useReadingTestLogic';

const passage = { id: 'passage-1', test_type: 'reading', sections: [] };
const questions = [{ id: 'q-1', question_number: 1, type: 'true_false_not_given' }];

async function reopen(testData, session) {
  mocks.initialize.mockResolvedValue({ testData, questions, session, user: mocks.user });
  const { result } = renderHook(() => useReadingTestLogic('done-session', { user: mocks.user }));
  await act(async () => {
    await result.current.loadTest('done-session', true);
  });
  return result.current.testResults;
}

describe('Reading result reopened later', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the time saved with a server-graded session', async () => {
    const results = await reopen(
      { ...passage, serverResult: { bandScore: 2, correctAnswers: 2, correctAnswersMap: {} } },
      {
        id: 'done-session',
        is_completed: true,
        score: 2,
        actual_duration_seconds: 1044,
        user_responses: {},
        content_data: { timeMetrics: { totalTimeSpent: 1044 } },
      }
    );
    expect(results.timeMetrics).toEqual({ totalTimeSpent: 1044 });
  });

  it('shows the duration column of an older browser-graded session', async () => {
    const results = await reopen(passage, {
      id: 'done-session',
      is_completed: true,
      score: 1,
      actual_duration_seconds: 48,
      user_responses: {},
      content_data: {},
    });
    expect(results.timeMetrics).toEqual({ totalTimeSpent: 48 });
  });

  it('keeps the passage times and answer changes saved with a server-graded session', async () => {
    const results = await reopen(
      { ...passage, serverResult: { bandScore: 2, correctAnswers: 2, correctAnswersMap: {} } },
      {
        id: 'done-session',
        is_completed: true,
        score: 2,
        actual_duration_seconds: 1044,
        user_responses: {},
        content_data: {
          timeMetrics: { totalTimeSpent: 1044 },
          passageTimes: { 0: 600, 1: 300, 2: 144 },
          answerChangeCounts: { 'q-1': 2 },
        },
      }
    );
    expect(results.passageTimes).toEqual({ 0: 600, 1: 300, 2: 144 });
    expect(results.answerChangeCounts).toEqual({ 'q-1': 2 });
  });
});
