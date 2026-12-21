import { useCallback, useEffect, useState } from 'react';
import { useLatestRequest } from './useLatestRequest';

/**
 * Loads one analytics report for a selectable date range.
 *
 * `data` keeps the previous report while the next range loads, so the page can
 * dim in place instead of dropping back to a skeleton. `fetchRange` must have a
 * stable identity.
 */
export function useRangeAnalytics(fetchRange, initialRange = '30D') {
  const [range, setRange] = useState(initialRange);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const requestGate = useLatestRequest();

  useEffect(() => {
    const request = requestGate.start();
    const applyIfCurrent = (next) => {
      if (requestGate.isCurrent(request)) setState(next);
    };

    setState((current) => ({ ...current, loading: true, error: null }));
    fetchRange(range.toLowerCase()).then(
      (data) => applyIfCurrent({ data, loading: false, error: null }),
      (error) => {
        console.error('Error loading analytics:', error);
        applyIfCurrent((current) => ({ ...current, loading: false, error }));
      }
    );
    return requestGate.invalidate;
  }, [fetchRange, range, attempt, requestGate]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { ...state, range, setRange, retry };
}
