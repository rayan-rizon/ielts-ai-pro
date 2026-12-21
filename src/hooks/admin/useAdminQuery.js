import { useEffect } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * How long an admin report counts as current. Going back to a tab inside this
 * window shows the cached report with no request; after it, the cached report
 * shows at once and refreshes in place.
 */
export const ADMIN_REPORT_STALE_MS = 30 * 1000;

/**
 * Cached read for an admin report.
 *
 * `data` keeps the previous report while a new range or window loads, so the
 * page dims in place instead of dropping back to a skeleton. Failed reads are
 * not retried here: readAdminRpc already retries dropped connections, and a
 * real error should reach the page at once.
 */
export function useAdminQuery(key, queryFn) {
  return useQuery({
    queryKey: ['admin', ...key],
    queryFn: async () => {
      try {
        return await queryFn();
      } catch (error) {
        console.error(`Error loading admin ${key[0]}:`, error);
        throw error;
      }
    },
    placeholderData: keepPreviousData,
    staleTime: ADMIN_REPORT_STALE_MS,
    retry: false,
  });
}

/**
 * Starts a report that a child component will read with useAdminQuery and the
 * same key, so it loads alongside the page instead of after the page renders.
 */
export function usePrefetchAdminQuery(key, queryFn) {
  const queryClient = useQueryClient();
  const cacheKey = JSON.stringify(key);
  useEffect(() => {
    void queryClient.prefetchQuery({
      queryKey: ['admin', ...JSON.parse(cacheKey)],
      queryFn,
      staleTime: ADMIN_REPORT_STALE_MS,
      retry: false,
    });
    // queryFn is read once per key; a new closure for the same key changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, cacheKey]);
}
