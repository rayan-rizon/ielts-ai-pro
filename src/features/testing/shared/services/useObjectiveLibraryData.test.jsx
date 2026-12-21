import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const quota = vi.hoisted(() => ({ resolve: null }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(() => new Promise((resolve) => (quota.resolve = resolve))),
  },
}));

import { useObjectiveLibraryData } from './useObjectiveLibraryData';

const page = {
  passages: [{ id: 'recent' }, { id: 'older' }, { id: 'paid' }],
  sessions: [],
  testCounts: {},
  questionCounts: {},
  durations: {},
  freeOrder: ['recent', 'older'],
  currentPage: 1,
  hasMore: false,
};

const setup = (
  activeTab = 'all',
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  fetchPage = vi.fn(async () => page)
) => {
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    ({ tab }) =>
      useObjectiveLibraryData({
        testType: 'reading',
        userData: { id: 'u1' },
        authLoading: false,
        activeTab: tab,
        fetchPage,
      }),
    { wrapper, initialProps: { tab: activeTab } }
  );
  return { fetchPage, client, ...hook };
};

const answerQuota = (limit) =>
  act(async () => quota.resolve({ data: { reading: { limit } }, error: null }));

describe('useObjectiveLibraryData', () => {
  beforeEach(() => {
    quota.resolve = null;
  });

  it('loads the catalogue without waiting for the quota', async () => {
    const { fetchPage, result } = setup();
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1));
    expect(result.current.isLoading).toBe(true);
    await answerQuota(-1);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it('tags the free starters from the quota once it arrives', async () => {
    const { result } = setup();
    await answerQuota(1);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.passages.map((p) => p.free_starter)).toEqual([true, false, false]);
  });

  it('leaves papers untagged for a learner with no allowance', async () => {
    const { result } = setup();
    await answerQuota(-1);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.passages.map((p) => p.free_starter)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('opens the starter tab only with the quota, and passes its limit', async () => {
    const { fetchPage, result, rerender } = setup();
    await answerQuota(2);
    await waitFor(() => expect(result.current.starterSetsAvailable).toBe(true));
    rerender({ tab: 'starter' });
    await waitFor(() =>
      expect(fetchPage).toHaveBeenCalledWith({ id: 'u1' }, { starterOnly: true, freeLimit: 2 })
    );
  });

  it('shows the saved library at once when opened again, then refreshes it', async () => {
    // The app keeps queries fresh for 5 minutes unless a query says otherwise.
    const appClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
    });
    const first = setup('all', appClient);
    await answerQuota(-1);
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    first.unmount();

    const again = setup('all', first.client, first.fetchPage);
    expect(again.result.current.isLoading).toBe(false);
    expect(again.result.current.passages).toHaveLength(3);
    // A test taken in between must show its progress: the list is read again.
    await waitFor(() => expect(first.fetchPage).toHaveBeenCalledTimes(2));
  });
});
