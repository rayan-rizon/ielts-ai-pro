import React from 'react';
import { cn } from '@/lib/cn';
import { NUM, PANEL } from '@/features/dashboard/components/primitives';

import { FOCUS, OUTCOME, STRONG, delay } from './cardStyles';

/** One card: a named region, so it is findable by heading and by screen reader. */
export function ResultCard({ title, aside, order = 0, className, children }) {
  const id = React.useId();
  return (
    <section
      aria-labelledby={id}
      style={delay(order * 80)}
      className={cn(PANEL, 'rc-up flex min-w-0 flex-col rounded-[14px] p-4', className)}
    >
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 id={id} className={cn(STRONG, 'text-sm font-extrabold leading-5 tracking-tight')}>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Small set of filters with counts. A filter with nothing in it is turned off. */
export function Filters({ options, value, onChange, className }) {
  return (
    <div className={cn('flex flex-wrap gap-0.5', className)}>
      {options.map(({ id, label, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          disabled={!count && id !== 'all'}
          onClick={() => onChange(id)}
          className={cn(
            FOCUS,
            'h-9 rounded-lg px-2.5 text-xs font-bold transition-colors duration-150 disabled:opacity-45 sm:h-7',
            value === id
              ? 'bg-[rgb(var(--rc-accent)/0.14)] text-[rgb(var(--rc-accent-ink))]'
              : 'text-slate-500 hover:bg-[#f4f3fb] dark:text-slate-400 dark:hover:bg-white/5'
          )}
        >
          {label} <span className={NUM}>{count}</span>
        </button>
      ))}
    </div>
  );
}

export function Swatch({ status, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn('h-2 w-2 shrink-0 rounded-[3px]', OUTCOME[status].fill, className)}
    />
  );
}
