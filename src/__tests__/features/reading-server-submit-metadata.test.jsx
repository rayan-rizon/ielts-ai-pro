import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  initialize: vi.fn(),
  objectiveRequest: vi.fn(),
  user: { id: 'learner-1', settings: {} },
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/reading-test/live-session', search: '' }),
}));
vi.mock('@/features/testing/paired/PairedContext', () => ({ usePairedTest: () => null }));
vi.mock('@/features/testing/reading/components/ReadingTest/context/ReadingTestContext', () => {
  const state = { answers: { 'q-1': 'TRUE' }, timeRemaining: 2400, highlights: [], notes: '' };
  const controls = { dispatch: vi.fn(), getLatestState: () => state };
  return { useReadingTestDispatch: () => controls, useReadingTestState: () => state };
});
vi.mock('@/lib/testInitializer', () => ({
  initializeTest: mocks.initialize,
  createTestSession: vi.fn(),
  getObjectiveStartErrorMessage: (error) => error.message,
  ObjectiveTestQuotaError: class extends Error {},
}));
vi.mock('@/features/testing/shared/services/TestSession', () => ({ TestSession: {} }));
vi.mock('@/features/testing/shared/services/objectiveTests', () => ({
  objectiveRequest: mocks.objectiveRequest,
  serverScoringEnabled: () => true,
}));
vi.mock('@/hooks/useTestNavigation', () => ({ useTestNavigation: () => ({}) }));
vi.mock('@/services/adaptiveLearningService', () => ({
  refreshLearningPathAfterTest: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/lib/queryClient', () => ({
  invalidateLearnerPracticeQueries: vi.fn(),
  queryClient: { invalidateQueries: vi.fn() },
}));
vi.mock('@/lib/tracking', () => ({ trackAppEvent: vi.fn() }));
vi.mock('@/lib/apiCache', () => ({ removeFromCache: vi.fn() }));
vi.mock('@/lib/supabase', () => {
  const chain = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === 'then' ? (resolve) => resolve({ data: null, error: null }) : () => chain,
    }
  );
  return { supabase: { from: () => chain } };
});

import { useReadingTestLogic } from '@/features/testing/reading/components/ReadingTest/hooks/useReadingTestLogic';

describe('server-graded Reading submit', () => {
  it('sends passage times and flagged questions with the answers', async () => {
    mocks.initialize.mockResolvedValue({
      testData: { id: 'passage-1', test_type: 'reading', sections: [] },
      questions: [{ id: 'q-1', question_number: 1, type: 'true_false_not_given' }],
      session: { id: 'live-session', is_completed: false, duration_minutes: 60, content_data: {} },
      user: mocks.user,
    });
    mocks.objectiveRequest.mockResolvedValue({
      completedNow: true,
      result: {
        bandScore: 2,
        correctAnswers: 1,
        totalQuestions: 40,
        percentage: 3,
        sectionStats: [],
        typeStats: {},
        correctAnswersMap: {},
      },
    });
    const { result } = renderHook(() =>
      useReadingTestLogic('live-session', {
        user: mocks.user,
        awardXP: vi.fn(),
        flaggedQuestions: new Set(['q-1']),
      })
    );
    await act(async () => {
      await result.current.loadTest('live-session');
    });
    await act(async () => {
      await result.current.handleSubmit({ passageTimes: { 0: 600, 1: 300 } });
    });

    expect(mocks.objectiveRequest).toHaveBeenCalledWith(
      'submit',
      expect.objectContaining({
        metadata: expect.objectContaining({
          passageTimes: { 0: 600, 1: 300 },
          flaggedQuestions: ['q-1'],
        }),
      })
    );
  });
});
