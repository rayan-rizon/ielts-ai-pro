import React from 'react';
import { SkeletonBlock, SkeletonHeader, SkeletonRows } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';

const LINE = 'rounded bg-stone-100 dark:bg-white/5 animate-pulse';

// Mirrors the Institutions page: header, access bar, view tabs and the institutions list.
export function InstitutionAdminSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading institutions"
      className="animate-panel-in min-w-0 space-y-3.5 pb-6"
    >
      <SkeletonHeader />
      <SkeletonBlock className="h-[74px]" />
      <div className="flex items-center justify-between gap-3">
        <div className={cn(LINE, 'h-8 w-56 rounded-lg')} />
        <div className={cn(LINE, 'hidden h-8 w-64 rounded-lg sm:block')} />
      </div>
      <SkeletonBlock className="h-9 rounded-b-none" />
      <SkeletonRows count={4} />
    </div>
  );
}

// Mirrors an institution's page: header, section tabs, setup steps, seat ledger, allocations.
export function InstitutionWorkspaceSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading institution"
      className="animate-panel-in min-w-0 space-y-3.5 pb-6"
    >
      <SkeletonHeader />
      <div className="flex gap-4 border-b border-stone-200/80 pb-2.5 dark:border-white/[0.07]">
        {[64, 56, 60, 48, 56].map((width, index) => (
          <div key={index} className={cn(LINE, 'h-4')} style={{ width }} />
        ))}
      </div>
      <SkeletonBlock className="h-36" />
      <SkeletonBlock className="h-32" />
      <SkeletonBlock className="h-20" />
    </div>
  );
}
