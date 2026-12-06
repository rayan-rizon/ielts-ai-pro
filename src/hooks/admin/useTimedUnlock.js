import { useCallback, useEffect, useRef, useState } from 'react';

// Test changes stay unlocked for a working window instead of re-locking after
// every action. The window slides: each successful change restarts it. It is
// kept in sessionStorage so a reload keeps it, and closing the tab locks.
export const UNLOCK_WINDOW_MS = 30 * 60 * 1000;
export const UNLOCK_STORAGE_KEY = 'ieltsai.admin.testChanges.unlockedUntil';

function readStoredUntil(storageKey) {
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    const until = Number(raw);
    return Number.isFinite(until) && until > Date.now() ? until : 0;
  } catch {
    return 0;
  }
}

function writeStoredUntil(storageKey, until) {
  try {
    if (until) window.sessionStorage.setItem(storageKey, String(until));
    else window.sessionStorage.removeItem(storageKey);
  } catch {
    // Storage can be unavailable (private mode). The in-memory window still works.
  }
}

export function useTimedUnlock({
  windowMs = UNLOCK_WINDOW_MS,
  storageKey = UNLOCK_STORAGE_KEY,
} = {}) {
  const [until, setUntil] = useState(() => readStoredUntil(storageKey));
  const [now, setNow] = useState(() => Date.now());
  const untilRef = useRef(until);
  untilRef.current = until;

  // Re-render once a minute for the countdown, and exactly at expiry.
  useEffect(() => {
    if (!until) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 15000);
    const expire = setTimeout(() => setNow(Date.now()), Math.max(0, until - Date.now()) + 50);
    return () => {
      clearInterval(tick);
      clearTimeout(expire);
    };
  }, [until]);

  const unlock = useCallback(() => {
    const next = Date.now() + windowMs;
    untilRef.current = next;
    writeStoredUntil(storageKey, next);
    setUntil(next);
    setNow(Date.now());
  }, [storageKey, windowMs]);

  const lock = useCallback(() => {
    untilRef.current = 0;
    writeStoredUntil(storageKey, 0);
    setUntil(0);
    setNow(Date.now());
  }, [storageKey]);

  // Read the live value inside async handlers, where render state can be stale.
  const isUnlocked = useCallback(() => untilRef.current > Date.now(), []);

  // Restart the window after a successful change, only while unlocked.
  const extend = useCallback(() => {
    if (untilRef.current > Date.now()) unlock();
  }, [unlock]);

  const unlocked = until > now;
  return {
    unlocked,
    minutesLeft: unlocked ? Math.max(1, Math.ceil((until - now) / 60000)) : 0,
    unlock,
    lock,
    extend,
    isUnlocked,
  };
}
