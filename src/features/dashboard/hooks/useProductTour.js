import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  clearProductTourSession,
  completeProductTour,
  hasQueuedProductTour,
  PRODUCT_TOUR_OPEN_EVENT,
  readProductTourSession,
  writeProductTourSession,
} from '../lib/productTourStorage';

const READY_CHECK_MS = 200;
const CLOSED = { phase: 'closed', index: 0 };
const WELCOME = { phase: 'welcome', index: 0 };

const isDashboardReady = () => Boolean(document.querySelector('[data-tour="dashboard-stats"]'));
const isAnotherDialogOpen = () => Boolean(document.querySelector('[role="dialog"]'));

/** The place the student had reached before a refresh, or the welcome card on a first visit. */
function getAutomaticStart(userId, stepCount) {
  const saved = readProductTourSession(userId);
  if (saved?.phase === 'steps') {
    return { phase: 'steps', index: Math.max(0, Math.min(saved.index || 0, stepCount - 1)) };
  }
  if (saved?.phase === 'finish') return { phase: 'finish', index: stepCount - 1 };
  return saved || hasQueuedProductTour(userId) ? WELCOME : null;
}

/**
 * Opens the automatic tour once the dashboard has loaded and nothing else is
 * asking for attention. The start is looked up at that moment, because the
 * student may have finished or skipped the tour while this was waiting.
 */
function openWhenDashboardIsClear(getStart, open) {
  const check = () => {
    const start = getStart();
    if (!start) return true;
    if (!isDashboardReady() || isAnotherDialogOpen()) return false;
    open(start);
    return true;
  };
  if (check()) return undefined;
  const timer = window.setInterval(() => {
    if (check()) window.clearInterval(timer);
  }, READY_CHECK_MS);
  return () => window.clearInterval(timer);
}

/**
 * Tour progress. It lives on the dashboard only: a queued tour waits until the
 * student gets there, and leaving part-way ends it.
 */
export default function useProductTour(userId, stepCount) {
  const { pathname } = useLocation();
  const onDashboard = pathname === createPageUrl('Dashboard');
  const [state, setState] = useState(CLOSED);

  const goTo = useCallback(
    (next) => {
      setState(next);
      writeProductTourSession(userId, next);
    },
    [userId]
  );

  const close = useCallback(() => {
    completeProductTour(userId);
    clearProductTourSession(userId);
    setState(CLOSED);
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    if (!onDashboard) {
      if (readProductTourSession(userId)) close();
      return undefined;
    }
    return openWhenDashboardIsClear(() => getAutomaticStart(userId, stepCount), goTo);
  }, [close, goTo, onDashboard, stepCount, userId]);

  useEffect(() => {
    if (!userId) return undefined;
    const open = () => goTo(WELCOME);
    window.addEventListener(PRODUCT_TOUR_OPEN_EVENT, open);
    return () => window.removeEventListener(PRODUCT_TOUR_OPEN_EVENT, open);
  }, [goTo, userId]);

  const next = () =>
    goTo(
      state.index >= stepCount - 1
        ? { phase: 'finish', index: stepCount - 1 }
        : { phase: 'steps', index: state.index + 1 }
    );
  const back = () => goTo({ phase: 'steps', index: Math.max(0, state.index - 1) });
  const begin = () => goTo({ phase: 'steps', index: 0 });

  return { ...state, begin, next, back, close };
}
