import { useCallback, useState } from 'react';
import { useAdminQuery } from './useAdminQuery';

/**
 * Loads one analytics report for a selectable date range.
 *
 * `report` names the report in the cache. `data` keeps the previous report
 * while the next range loads, so the page can dim in place instead of dropping
 * back to a skeleton; returning to the tab shows the cached report at once.
 */
export function useRangeAnalytics(report, fetchRange, initialRange = '30D') {
  const [range, setRange] = useState(initialRange);
  const { data, error, isFetching, refetch } = useAdminQuery([report, range], () =>
    fetchRange(range.toLowerCase())
  );

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  return { data: data ?? null, loading: isFetching, error: error ?? null, range, setRange, retry };
}
