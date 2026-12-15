import { beforeEach, describe, expect, it, vi } from 'vitest';

// Live, 2026-12-15: moving to the last passage started a save, and Finish sent
// the submit before that save answered. The submit carried the old revision and
// the server refused it (409), so the learner saw "Failed to submit test".
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/lib/csrf', () => ({ getSupabaseFunctionHeaders: () => ({}) }));

import { objectiveRequest } from '@/features/testing/shared/services/objectiveTests';

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};

describe('objective-tests requests for one session', () => {
  beforeEach(() => invoke.mockReset());

  it('send a submit only after the save in flight has answered, with its revision', async () => {
    const save = deferred();
    invoke.mockReturnValueOnce(save.promise).mockResolvedValueOnce({
      data: { revision: 2, result: { correctAnswers: 1 } },
      error: null,
    });

    const saving = objectiveRequest('save', { sessionId: 'order-1', answers: { q: 'A' } });
    const submitting = objectiveRequest('submit', { sessionId: 'order-1', answers: { q: 'A' } });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(invoke).toHaveBeenCalledTimes(1);

    save.resolve({ data: { revision: 1 }, error: null });
    await saving;
    await submitting;

    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke.mock.calls[1][1].body).toMatchObject({ action: 'submit', expectedRevision: 1 });
  });

  it('still sends the submit when the save before it failed', async () => {
    invoke
      .mockResolvedValueOnce({ data: null, error: { message: 'offline' } })
      .mockResolvedValueOnce({ data: { revision: 1, result: { correctAnswers: 0 } }, error: null });

    const saving = objectiveRequest('save', { sessionId: 'order-2', answers: {} });
    const submitting = objectiveRequest('submit', { sessionId: 'order-2', answers: {} });

    await expect(saving).rejects.toThrow();
    await expect(submitting).resolves.toMatchObject({ revision: 1 });
  });

  it('does not hold back requests for a different session', async () => {
    const save = deferred();
    invoke
      .mockReturnValueOnce(save.promise)
      .mockResolvedValueOnce({ data: { revision: 1 }, error: null });

    objectiveRequest('save', { sessionId: 'order-3', answers: {} });
    const other = objectiveRequest('load', { sessionId: 'order-4' });
    await other;

    expect(invoke).toHaveBeenCalledTimes(2);
    save.resolve({ data: { revision: 1 }, error: null });
  });
});
