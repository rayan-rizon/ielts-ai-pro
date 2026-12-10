import React from 'react';
import { cn } from '@/lib/cn';
import { MUTED, NUM } from '@/features/dashboard/components/primitives';
import { FIELD } from '../entry/AuthFields';

// One settings group: what it is on the leading side, its controls on the trailing side.
export function SettingsSection({ id, title, note, children }) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-x-10 gap-y-4 px-5 py-6 sm:px-6 md:grid-cols-[13rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id={id} className="text-sm font-extrabold text-foreground">
          {title}
        </h2>
        <p className={cn(MUTED, 'mt-1 text-[13px] leading-relaxed')}>{note}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function SettingsField({ id, label, optional, className, ...input }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-bold text-foreground">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      <input id={id} className={FIELD} {...input} />
    </div>
  );
}

export function ReadOnlyRow({ label, children, mono }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className={cn('min-w-0 text-[13px] font-semibold text-foreground', mono && NUM)}>
        {children}
      </dd>
    </div>
  );
}
