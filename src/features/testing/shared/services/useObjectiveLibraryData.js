import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { objectiveQuotaQuery } from '../quota/useObjectiveTestQuota';
import { tagFreeStarters } from './objectiveCatalogue';

const EMPTY_LIBRARY = {
  passages: [],
  sessions: [],
  testCounts: {},
  questionCounts: {},
  durations: {},
};

function resolveTab(activeTab, starterSetsAvailable) {
  return !starterSetsAvailable && activeTab === 'starter' ? 'all' : activeTab;
}

function useLoadMore(queryClient, fetchPage) {
  const { mutate, isPending } = useMutation({
    mutationFn: ({ previous, ownerId, onlyStarter, freeLimit }) =>
      fetchPage(
        { id: ownerId },
        {
          page: previous.currentPage + 1,
          existingData: previous,
          starterOnly: onlyStarter,
          freeLimit,
        }
      ),
    onSuccess: (next, { key, previous }) => {
      queryClient.setQueryData(key, (current) => (current === previous ? next : current));
    },
    onError: (error) => console.error('Error loading more tests:', error),
  });

  function handleLoadMore({ data, userId, starterOnly, queryKey, freeLimit }) {
    if (data?.hasMore && !isPending) {
      mutate({
        previous: data,
        ownerId: userId,
        onlyStarter: starterOnly,
        key: queryKey,
        freeLimit,
      });
    }
  }

  return { loadMore: handleLoadMore, isLoadingMore: isPending };
}

function libraryLoadStatus(catalogue, quota, authLoading) {
  return {
    loadError: catalogue.data ? null : (quota.error ?? catalogue.error),
    retryLoad: quota.error ? quota.refetch : catalogue.refetch,
    isLoading: authLoading || quota.isLoading || catalogue.isLoading,
  };
}

/**
 * The full catalogue loads alongside the quota: free starters are tagged from
 * the quota afterwards. Only the starter tab, a free-plan view, needs the limit
 * to choose its papers.
 */
function catalogueRequest({ testType, userId, starterOnly, freeLimit }) {
  if (starterOnly) {
    return {
      queryKey: ['objective-library', testType, userId, true, freeLimit],
      options: { starterOnly, freeLimit },
      pageLimit: freeLimit,
    };
  }
  return {
    queryKey: ['objective-library', testType, userId, false],
    options: { starterOnly },
    pageLimit: -1,
  };
}

/** What the learner's free allowance means for this library and tab. */
function quotaView(quota, testType, activeTab) {
  const freeLimit = allowanceOf(quota.data, testType);
  const starterSetsAvailable = freeLimit > 0;
  const selectedTab = resolveTab(activeTab, starterSetsAvailable);
  const starterOnly = selectedTab === 'starter';
  return {
    freeLimit,
    starterSetsAvailable,
    selectedTab,
    starterOnly,
    tagLimit: tagLimitFor(quota, starterOnly, freeLimit),
  };
}

/** The free-start limit for a test type; -1 when there is none or it is unknown. */
function allowanceOf(quotas, testType) {
  return quotas?.[testType]?.limit ?? -1;
}

/** Free starters are tagged once the quota is known; the starter tab's papers already are. */
function tagLimitFor(quota, starterOnly, freeLimit) {
  return quota.isSuccess && !starterOnly ? freeLimit : -1;
}

function useTaggedPassages(data, tagLimit) {
  return useMemo(
    () => tagFreeStarters(data?.passages ?? [], data?.freeOrder, tagLimit),
    [data?.passages, data?.freeOrder, tagLimit]
  );
}

export function useObjectiveLibraryData({ testType, userData, authLoading, activeTab, fetchPage }) {
  const queryClient = useQueryClient();
  const userId = userData?.id;
  const quota = useQuery(objectiveQuotaQuery(userId));
  const { freeLimit, starterSetsAvailable, selectedTab, starterOnly, tagLimit } = quotaView(
    quota,
    testType,
    activeTab
  );
  const { queryKey, options, pageLimit } = catalogueRequest({
    testType,
    userId,
    starterOnly,
    freeLimit,
  });
  const catalogue = useQuery({
    queryKey,
    // A return visit shows the saved list at once and reads it again, so a
    // test just taken shows its progress.
    staleTime: 0,
    enabled: !authLoading && !!userId && (!starterOnly || quota.isSuccess),
    queryFn: () => fetchPage({ id: userId }, options),
  });

  const { data } = catalogue;
  const passages = useTaggedPassages(data, tagLimit);
  const { loadMore, isLoadingMore } = useLoadMore(queryClient, fetchPage);
  return {
    data,
    ...libraryLoadStatus(catalogue, quota, authLoading),
    starterSetsAvailable,
    selectedTab,
    isLoadingMore,
    handleLoadMore: () => loadMore({ data, userId, starterOnly, queryKey, freeLimit: pageLimit }),
    ...(data ?? EMPTY_LIBRARY),
    passages,
  };
}
