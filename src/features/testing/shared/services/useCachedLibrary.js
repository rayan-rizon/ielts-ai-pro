import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const PAGE_SIZE = 32;

/**
 * A library list kept in React Query. Opening the library again shows the
 * saved list at once and refreshes it in the background, so progress from a
 * test just taken still arrives. Before, every visit started from a skeleton.
 */
export function useCachedLibrary({ name, userData, authLoading, fetchPage }) {
  const queryKey = ['library', name, userData?.id ?? null];
  const query = useQuery({
    queryKey,
    enabled: !authLoading,
    staleTime: 0,
    retry: false,
    queryFn: async () => {
      try {
        return await fetchPage(userData, 1, PAGE_SIZE);
      } catch (error) {
        console.error(`Error loading ${name} data:`, error);
        throw error;
      }
    },
  });

  const data = query.data ?? null;
  const { isLoadingMore, handleLoadMore } = useLoadMore({
    name,
    userData,
    fetchPage,
    queryKey,
    data,
  });
  return { data, isLoading: authLoading || query.isPending, isLoadingMore, handleLoadMore };
}

function useLoadMore({ name, userData, fetchPage, queryKey, data }) {
  const queryClient = useQueryClient();
  const more = useMutation({
    mutationFn: (previous) =>
      fetchPage(userData, (previous.currentPage || 1) + 1, PAGE_SIZE, previous),
    onSuccess: (next, previous) =>
      queryClient.setQueryData(queryKey, (current) => (current === previous ? next : current)),
    onError: (error) => console.error(`Error loading more ${name} tests:`, error),
  });
  const handleLoadMore = () => {
    if (data?.hasMore && !more.isPending) more.mutate(data);
  };
  return { isLoadingMore: more.isPending, handleLoadMore };
}

/** Each of `defaults`' keys, from `data` when it has a value there. */
export function libraryFields(data, defaults) {
  return Object.fromEntries(
    Object.entries(defaults).map(([key, empty]) => [key, data?.[key] || empty])
  );
}
