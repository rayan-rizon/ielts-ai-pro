import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  routeId: 'test-1',
  initialize: vi.fn(),
  start: vi.fn(),
  navigate: vi.fn(),
  user: { id: 'learner-1', settings: {} },
  objectiveRequest: vi.fn(),
}));
vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: mocks.routeId }),
  useNavigate: () => mocks.navigate,
}));
vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ userProfile: mocks.user, loading: false }),
}));
vi.mock('@/features/testing/paired/PairedContext', () => ({ usePairedTest: () => null }));
vi.mock('@/lib/testInitializer', () => ({
  initializeTest: mocks.initialize,
  createTestSession: mocks.start,
  getObjectiveStartErrorMessage: (error) => error.message,
}));
vi.mock('@/features/testing/shared/services/TestSession', () => ({ TestSession: {} }));
vi.mock('@/features/testing/shared/services/objectiveTests', () => ({
  objectiveRequest: mocks.objectiveRequest,
  serverScoringEnabled: () => true,
}));
vi.mock('@/services/adaptiveLearningService', () => ({
  refreshLearningPathAfterTest: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/lib/queryClient', () => ({ invalidateLearnerPracticeQueries: vi.fn() }));
vi.mock('@/lib/tracking', () => ({ trackAppEvent: vi.fn() }));
vi.mock('@/lib/apiCache', () => ({ removeFromCache: vi.fn() }));
vi.mock(
  '@/features/testing/listening/components/ListeningTest/context/ListeningTestContext',
  async () => {
    const { useListeningTestStore: store } =
      await import('@/features/testing/listening/store/useListeningTestStore');
    const { dispatchListeningAction, LISTENING_ACTIONS } =
      await import('@/features/testing/listening/store/listeningTestDispatcher');
    const controls = {
      dispatch: (action) => dispatchListeningAction(store, action),
      ACTIONS: LISTENING_ACTIONS,
      setAudioTimeRef: vi.fn(),
    };
    return { useListeningTestState: () => store(), useListeningTestDispatch: () => controls };
  }
);

import { useListeningTestLogic } from '@/features/testing/listening/components/ListeningTest/hooks/useListeningTestLogic';
import { useListeningTestStore as store } from '@/features/testing/listening/store/useListeningTestStore';

const testData = {
  id: 'test-1',
  content: [1, 2, 3, 4].map((section_number) => ({
    section_number,
    audio_url: `/part-${section_number}.mp3`,
  })),
};
const questions = Array.from({ length: 40 }, (_, index) => ({
  id: `q-${index + 1}`,
  type: 'multiple_choice',
  section: Math.floor(index / 10) + 1,
  question_number: index + 1,
}));

describe('server-graded Listening submit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.routeId = 'live-session';
    store.getState().resetTest();
    store.getState().setSession(null);
    window.history.replaceState({}, '', '/listening-test/live-session');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the flagged answer keys with the answers', async () => {
    mocks.initialize.mockResolvedValue({
      testData,
      questions,
      user: mocks.user,
      session: {
        id: 'live-session',
        is_completed: false,
        test_mode: 'practice',
        created_at: new Date().toISOString(),
        duration_minutes: 40,
        user_responses: { 'q-1': 'A' },
        content_data: {},
      },
    });
    mocks.objectiveRequest.mockResolvedValue({
      completedNow: true,
      result: { bandScore: 2, correctAnswers: 1, totalQuestions: 40, answersMap: {} },
    });
    const { result } = renderHook(() => useListeningTestLogic());
    await waitFor(() => expect(store.getState().session?.id).toBe('live-session'));
    act(() => store.getState().toggleFlag('q-7'));

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mocks.objectiveRequest).toHaveBeenCalledWith(
      'submit',
      expect.objectContaining({
        metadata: expect.objectContaining({ flaggedQuestions: ['q-7'] }),
      })
    );
  });
});
