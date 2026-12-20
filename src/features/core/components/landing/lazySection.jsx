import React, { lazy, useState } from 'react';
import { handleChunkErrorsLocally, isChunkLoadError } from '@/lib/chunkLoadRecovery';

const RETRY_DELAY_MS = 800;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One retry covers the common mobile case: a request dropped on a flaky
 * connection. A chunk that is gone because a newer deployment replaced it fails
 * the retry too, and the section's error boundary takes over from there.
 */
async function importWithRetry(loader) {
  try {
    return await loader();
  } catch (error) {
    if (!isChunkLoadError(error)) throw error;
    await wait(RETRY_DELAY_MS);
    return loader();
  }
}

/**
 * A lazily loaded landing section that can be fetched ahead of time.
 *
 * `React.lazy` suspends on its first render even when the module has already
 * been downloaded, because it only learns that through a promise. Once
 * `preload()` has finished, the section renders the module straight away, so a
 * prefetched section never shows a loading state at all.
 */
export function lazySection(loader) {
  let loaded = null;
  let pending = null;

  const preload = () => {
    pending ??= importWithRetry(loader).then(
      (module) => {
        loaded = module;
        return module;
      },
      (error) => {
        pending = null;
        throw error;
      }
    );
    return pending;
  };

  const Lazy = lazy(preload);

  function Section(props) {
    // Decided once per mount: switching from the lazy wrapper to the module's
    // own component later would remount it and replay its entrance.
    const [renderDirectly] = useState(() => loaded !== null);
    if (renderDirectly) {
      const Component = loaded.default;
      return <Component {...props} />;
    }
    return <Lazy {...props} />;
  }

  Section.preload = preload;
  return Section;
}

/**
 * Fetch section modules while the browser is idle after the page has loaded,
 * so they are ready before the visitor scrolls to them. Skipped when the
 * visitor has asked the browser to save data; sections then load on approach.
 */
export function prefetchWhenIdle(sections) {
  if (typeof window === 'undefined') return () => {};
  if (navigator.connection?.saveData) return () => {};

  let cancelled = false;
  let idleHandle = null;
  const requestIdle = window.requestIdleCallback ?? ((cb) => window.setTimeout(cb, 1200));
  const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;

  const run = () => {
    if (cancelled) return;
    sections.forEach((section) => section.preload().catch(() => {}));
  };
  const schedule = () => {
    idleHandle = requestIdle(run, { timeout: 3000 });
  };

  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });

  return () => {
    cancelled = true;
    window.removeEventListener('load', schedule);
    if (idleHandle !== null) cancelIdle(idleHandle);
  };
}

/**
 * Hand failures of the given modules' chunks to the page instead of the global
 * reload. Each module is matched by the file name it is built to (for example
 * `PricingSection-a1b2c3.js`), as it appears in the browser's import error.
 * Safari's error names no file, so there the global reload still applies.
 */
export function ownChunkErrors(moduleNames) {
  const pattern = new RegExp(`/(${moduleNames.join('|')})(-[\\w-]+)?\\.(js|jsx)\\b`);
  return handleChunkErrorsLocally((message) => pattern.test(message));
}
