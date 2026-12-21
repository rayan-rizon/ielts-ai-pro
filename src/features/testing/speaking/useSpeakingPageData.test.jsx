import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetchData: vi.fn() }));
vi.mock('./speakingDataService', () => ({ fetchSpeakingData: mocks.fetchData }));

import { useSpeakingPageData } from './useSpeakingPageData';

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const pageFor = (user, id = 'p1', extra = {}) => ({
  passages: [{ id }],
  sessions: [],
  testCounts: {},
  questionCounts: {},
  durations: {},
  wordLimits: {},
  currentUser: user,
  currentPage: 1,
  hasMore: false,
  ...extra,
});

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
let client;
const wrapper = ({ children }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const mount = (user, authLoading = false) =>
  renderHook(({ user: u, loading }) => useSpeakingPageData(u, loading), {
    wrapper,
    initialProps: { user, loading: authLoading },
  });

describe('useSpeakingPageData', () => {
  beforeEach(() => {
    mocks.fetchData.mockReset();
    client = newClient();
  });

  it('loads the list once when the same learner object is replaced mid-load', async () => {
    const first = deferred();
    mocks.fetchData.mockReturnValueOnce(first.promise);
    const { result, rerender } = mount({ id: 'u1' });

    // The auth context hands out a fresh profile object for the same learner.
    rerender({ user: { id: 'u1', target_band_score: 7 }, loading: false });
    rerender({ user: { id: 'u1', target_band_score: 7.5 }, loading: false });

    await act(async () => first.resolve(pageFor({ id: 'u1' })));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mocks.fetchData).toHaveBeenCalledTimes(1);
    expect(result.current.passages).toEqual([{ id: 'p1' }]);
  });

  it('loads again for a different learner', async () => {
    mocks.fetchData.mockImplementation(async (user) => pageFor(user));
    const { rerender } = mount({ id: 'u1' });
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalledTimes(1));

    rerender({ user: { id: 'u2' }, loading: false });
    await waitFor(() => expect(mocks.fetchData).toHaveBeenCalledTimes(2));
    expect(mocks.fetchData.mock.calls[1][0]).toEqual({ id: 'u2' });
  });

  it('waits for auth before loading', () => {
    const { result } = mount({ id: 'u1' }, true);
    expect(mocks.fetchData).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(true);
  });

  it('shows the saved list at once when opened again, then refreshes it', async () => {
    mocks.fetchData.mockResolvedValueOnce(pageFor({ id: 'u1' }, 'old'));
    const first = mount({ id: 'u1' });
    await waitFor(() => expect(first.result.current.passages).toEqual([{ id: 'old' }]));
    first.unmount();

    const fresh = deferred();
    mocks.fetchData.mockReturnValueOnce(fresh.promise);
    const again = mount({ id: 'u1' });
    expect(again.result.current.isLoading).toBe(false);
    expect(again.result.current.passages).toEqual([{ id: 'old' }]);

    await act(async () => fresh.resolve(pageFor({ id: 'u1' }, 'new')));
    await waitFor(() => expect(again.result.current.passages).toEqual([{ id: 'new' }]));
    expect(mocks.fetchData).toHaveBeenCalledTimes(2);
  });

  it('loads the next page onto the list', async () => {
    mocks.fetchData.mockResolvedValueOnce(pageFor({ id: 'u1' }, 'p1', { hasMore: true }));
    const { result } = mount({ id: 'u1' });
    await waitFor(() => expect(result.current.passages).toEqual([{ id: 'p1' }]));

    mocks.fetchData.mockImplementationOnce(async (user, page, size, previous) => ({
      ...previous,
      passages: [...previous.passages, { id: 'p2' }],
      currentPage: page,
      hasMore: false,
    }));
    act(() => result.current.handleLoadMore());
    await waitFor(() => expect(result.current.passages).toEqual([{ id: 'p1' }, { id: 'p2' }]));
    expect(mocks.fetchData.mock.calls[1].slice(1, 3)).toEqual([2, 32]);
  });
});
