import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchWritingData: vi.fn() }));
vi.mock('./writingDataService', () => ({ fetchWritingData: mocks.fetchWritingData }));

import { useWritingData } from './useWritingData';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const pageFor = (user) => ({
  passages: [{ id: 'p1' }],
  sessions: [],
  testCounts: {},
  questionCounts: {},
  durations: {},
  currentUser: user,
  currentPage: 1,
  hasMore: false,
});

describe('useWritingData', () => {
  beforeEach(() => mocks.fetchWritingData.mockReset());

  it('loads the list once when the same learner object is replaced mid-load', async () => {
    const first = deferred();
    mocks.fetchWritingData.mockReturnValueOnce(first.promise);
    const { result, rerender } = renderHook(({ user }) => useWritingData(user, false), {
      initialProps: { user: { id: 'u1' } },
    });

    // The auth context hands out a fresh profile object for the same learner.
    rerender({ user: { id: 'u1', target_band_score: 7 } });
    rerender({ user: { id: 'u1', target_band_score: 7.5 } });

    await act(async () => first.resolve(pageFor({ id: 'u1' })));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mocks.fetchWritingData).toHaveBeenCalledTimes(1);
    expect(result.current.passages).toEqual([{ id: 'p1' }]);
  });

  it('loads again for a different learner', async () => {
    mocks.fetchWritingData.mockImplementation(async (user) => pageFor(user));
    const { rerender } = renderHook(({ user }) => useWritingData(user, false), {
      initialProps: { user: { id: 'u1' } },
    });
    await waitFor(() => expect(mocks.fetchWritingData).toHaveBeenCalledTimes(1));

    rerender({ user: { id: 'u2' } });
    await waitFor(() => expect(mocks.fetchWritingData).toHaveBeenCalledTimes(2));
    expect(mocks.fetchWritingData.mock.calls[1][0]).toEqual({ id: 'u2' });
  });

  it('waits for auth before loading', () => {
    renderHook(() => useWritingData({ id: 'u1' }, true));
    expect(mocks.fetchWritingData).not.toHaveBeenCalled();
  });
});
