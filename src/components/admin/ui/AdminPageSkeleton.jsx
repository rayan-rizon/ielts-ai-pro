import { useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Admin page frame and loading placeholders.
 *
 * Kept free of framer-motion, Radix and icons: App.jsx renders these as the
 * route fallback, so whatever this file imports lands in the entry bundle that
 * every landing-page visitor downloads.
 */

/** Page gutter and backdrop shared by the panel and by its loading state. */
export const AdminPageShell = ({ children }) => (
  <div
    data-admin-surface=""
    className="relative min-h-screen overflow-hidden isolate bg-stone-100 transition-colors duration-300 dark:bg-[#08080a]"
  >
    {/* Quiet instrument-panel backdrop: a faint dot grid, no colour, no external assets. */}
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden opacity-60 dark:opacity-30 bg-[radial-gradient(circle_at_1px_1px,rgb(168_162_158/0.35)_1px,transparent_0)] dark:bg-[radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.06)_1px,transparent_0)] bg-size-[22px_22px]"
    />
    <div className="relative z-10 mx-auto min-h-screen w-full max-w-[1700px] p-3 sm:p-4 md:p-8 lg:p-10">
      {children}
    </div>
  </div>
);

/** Matches Tailwind's `animate-pulse` duration. */
const PULSE_MS = 2000;
const PULSE = 'animate-pulse [animation-delay:var(--pulse-phase,0ms)]';

/*
 * One step darker than the stone-100 page behind it. At stone-100 the blocks
 * were the page's own colour and only their hairline borders could be seen.
 */
const FILL = 'bg-stone-200/70 dark:bg-white/[0.06]';

export const SkeletonBlock = ({ className }) => (
  <div
    className={cn(
      'rounded-xl border border-stone-200/80 dark:border-white/[0.07]',
      FILL,
      PULSE,
      className
    )}
  />
);

export const SkeletonHeader = () => (
  <div className="w-full space-y-2.5">
    <div className={cn('h-7 w-44 rounded-md', FILL, PULSE)} />
    <div className={cn('h-3 w-64 max-w-full rounded', FILL, PULSE)} />
  </div>
);

const KPI_COLUMNS = { 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' };

export const SkeletonKpiRow = ({ count = 3, className }) => (
  <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3', KPI_COLUMNS[count], className)}>
    {Array.from({ length: count }, (_, i) => (
      <SkeletonBlock key={i} className="h-[84px]" />
    ))}
  </div>
);

export const SkeletonRows = ({ count = 5, className }) => (
  <div className={cn('space-y-2', className)}>
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className={cn('h-11 rounded-lg', FILL, PULSE)} />
    ))}
  </div>
);

/**
 * Composite loading state for a whole admin page: header + KPI row +
 * chart/content panels, in this system's proportions. `panels` controls
 * how many chart-shaped blocks render (first one spans 2 columns on large
 * screens, matching the "one big chart, one side panel" layout most admin
 * pages use); pass `rows` for pages whose body is a list/table instead.
 *
 * Several of these can follow one another while one page loads: route chunk,
 * then tab chunk, then the tab's own data. Two things make them read as one
 * placeholder: no entrance animation, and a pulse phase taken from the page
 * clock so a replacement continues the beat instead of restarting it.
 */
export const AdminPageSkeleton = ({ kpis = 3, panels = 1, rows = 0, className }) => {
  const [phase] = useState(() => `-${Math.round(performance.now() % PULSE_MS)}ms`);

  return (
    <div
      role="status"
      aria-label="Loading page"
      className={cn('space-y-4 pb-6', className)}
      style={{ '--pulse-phase': phase }}
    >
      <SkeletonHeader />
      {kpis > 0 && <SkeletonKpiRow count={kpis} />}
      {panels > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Array.from({ length: panels }, (_, i) => (
            <SkeletonBlock
              key={i}
              className={cn('h-64', i === 0 && panels > 1 && 'lg:col-span-2')}
            />
          ))}
        </div>
      )}
      {rows > 0 && <SkeletonRows count={rows} />}
    </div>
  );
};
