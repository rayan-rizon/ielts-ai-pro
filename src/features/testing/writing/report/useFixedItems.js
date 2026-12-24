import { useEffect, useState } from 'react';

/** The fixes a learner has ticked, kept in this browser per marked answer. */
export function useFixedItems(reportKey) {
  const storageKey = reportKey ? `writing-fixed:${reportKey}` : null;
  const [fixed, setFixed] = useState(() => {
    if (!storageKey) return [];
    try {
      return JSON.parse(window.localStorage.getItem(storageKey) || '[]');
    } catch {
      return [];
    }
  });
  useEffect(() => {
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(fixed));
    } catch {
      // Storage can be unavailable (private mode); ticks then last for this visit.
    }
  }, [fixed, storageKey]);
  const toggle = (key) =>
    setFixed((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    );
  return { fixed, toggle };
}
