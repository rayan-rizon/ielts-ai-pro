import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchSpeakingData: vi.fn() }));
vi.mock('./speakingDataService', () => ({ fetchSpeakingData: mocks.fetchSpeakingData }));

import { useSpeakingPageData } from './useSpeakingPageData';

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

describe('useSpeakingPageData', () => {
  beforeEach(() => mocks.fetchSpeakingData.mockReset());

  it('loads the list once when the same learner object is replaced mid-load', async () => {
    const first = deferred();
    mocks.fetchSpeakingData.mockReturnValueOnce(first.promise);
    const { result, rerender } = renderHook(({ user }) => useSpeakingPageData(user, false), {
      initialProps: { user: { id: 'u1' } },
    });

    // The auth context hands out a fresh profile object for the same learner.
    rerender({ user: { id: 'u1', target_band_score: 7 } });
    rerender({ user: { id: 'u1', target_band_score: 7.5 } });

    await act(async () => first.resolve(pageFor({ id: 'u1' })));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mocks.fetchSpeakingData).toHaveBeenCalledTimes(1);
    expect(result.current.passages).toEqual([{ id: 'p1' }]);
  });

  it('loads again for a different learner', async () => {
    mocks.fetchSpeakingData.mockImplementation(async (user) => pageFor(user));
    const { rerender } = renderHook(({ user }) => useSpeakingPageData(user, false), {
      initialProps: { user: { id: 'u1' } },
    });
    await waitFor(() => expect(mocks.fetchSpeakingData).toHaveBeenCalledTimes(1));

    rerender({ user: { id: 'u2' } });
    await waitFor(() => expect(mocks.fetchSpeakingData).toHaveBeenCalledTimes(2));
    expect(mocks.fetchSpeakingData.mock.calls[1][0]).toEqual({ id: 'u2' });
  });

  it('waits for auth before loading', () => {
    renderHook(() => useSpeakingPageData({ id: 'u1' }, true));
    expect(mocks.fetchSpeakingData).not.toHaveBeenCalled();
  });
});
