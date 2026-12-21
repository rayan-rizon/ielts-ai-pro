import React from 'react';
import { PANEL } from '@/features/dashboard/components/panelStyles';
import { cn } from '@/lib/cn';

/**
 * Placeholder for a learner page whose code is still downloading. It fills the
 * page area only, so the sidebar stays visible and usable.
 *
 * Lands in the entry bundle (App.jsx renders it), so keep it free of
 * framer-motion, Radix and icons.
 */
const Block = ({ className }) => (
  <div className={cn('animate-pulse rounded bg-[#eceafa] dark:bg-white/6', className)} />
);

export default function LearnerPageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="min-h-full bg-[#f8f8fb] px-3 py-4 pb-10 dark:bg-[#08080a] sm:px-4 md:px-5 md:py-5"
    >
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="space-y-2.5">
          <Block className="h-7 w-44" />
          <Block className="h-3 w-64 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={cn(PANEL, 'space-y-3 p-4')}>
              <Block className="h-3 w-28" />
              <Block className="h-20 w-full rounded-lg" />
              <Block className="h-3 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
