import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeTest } from '@/lib/testInitializer';

// With server grading on, a test finished before the server kept attempts has
// no attempt there, and objective-tests answers its load with a 409. The
// result must still open from the saved session, as the mobile app does.
const sessionId = '223e4567-e89b-12d3-a456-426614174000';
const passageId = '123e4567-e89b-12d3-a456-426614174000';
const state = vi.hoisted(() => ({ session: null as Record<string, unknown> | null }));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        maybeSingle: async () => ({ data: state.session, error: null }),
        order: () => query,
        limit: async () => ({ data: [], error: null }),
      };
      return query;
    },
  },
}));
vi.mock('@/entities', () => ({
  Passage: {
    getByIdCached: async () => ({
      id: passageId,
      title: 'Listening',
      test_type: 'listening',
      content: '[]',
    }),
  },
  Question: { listByPassageIdCached: async () => [] },
  User: { me: async () => null },
}));
const objectiveRequest = vi.hoisted(() => vi.fn());
vi.mock('@/features/testing/shared/services/objectiveTests', () => ({
  serverScoringEnabled: () => true,
  objectiveRequest,
}));

const savedSession = (isCompleted: boolean) => ({
  id: sessionId,
  passage_id: passageId,
  test_type: 'listening',
  is_completed: isCompleted,
  user_responses: { q1: 'A' },
});

describe('server-graded test loading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    objectiveRequest.mockRejectedValue(
      Object.assign(new Error('This test could not be loaded or saved.'), { status: 409 })
    );
  });

  it('opens a finished test from its saved session when the server has no attempt', async () => {
    state.session = savedSession(true);
    const result = await initializeTest({
      type: 'listening',
      id: sessionId,
      viewResults: true,
      user: { id: 'learner' },
    });
    expect(objectiveRequest).toHaveBeenCalledWith('load', { sessionId });
    expect(result.session).toMatchObject({ id: sessionId, user_responses: { q1: 'A' } });
    expect(result.testData).toMatchObject({ id: passageId });
  });

  it('still reports a failed load for a test that is not finished', async () => {
    state.session = savedSession(false);
    await expect(
      initializeTest({ type: 'listening', id: sessionId, user: { id: 'learner' } })
    ).rejects.toThrow('This test could not be loaded or saved.');
  });
});
