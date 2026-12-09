import React from 'react';
import { cn } from '@/lib/cn';

/**
 * Learner panel card surface — matching the dashboard's hairline elevation system:
 * crisp lavender-tinged white gradient in light mode, obsidian surface in dark mode.
 */
export const CARD =
  'rounded-xl border border-[#e4e2f0] dark:border-white/[0.07] bg-linear-to-b from-white to-[#faf9ff] dark:from-[#141319] dark:to-[#100f15]';

/** Hairline between rows inside a card matching dashboard primitives. */
export const ROW_RULE = 'border-t border-[#eceafa] first:border-t-0 dark:border-white/[0.07]';

/** Quiet inset surface for tiles and tracks — matching dashboard WELL. */
export const INSET = 'bg-[#f4f3fb] dark:bg-white/[0.07]';

/** Secondary nested tile surface — matching dashboard TILE. */
export const TILE =
  'rounded-lg border border-[#ebeaf7] bg-[#fbfbfe] transition-colors duration-150 dark:border-white/11 dark:bg-white/5.5';

export const SECONDARY_TEXT = 'text-slate-500 dark:text-slate-400';

export function PlanCard({ as: Tag = 'section', className, children, ...rest }) {
  return (
    <Tag className={cn(CARD, 'flex flex-col gap-3 p-4', className)} {...rest}>
      {children}
    </Tag>
  );
}

/** Title is the loudest thing in a card; the aside is the quietest. Anchored with an accent rail matching PanelTitle. */
export function CardHeader({ title, aside, children, accent = true }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {accent && (
          <span
            className="h-3.5 w-[3px] shrink-0 rounded-full bg-[#5a63df] dark:bg-[#8f97ff]"
            aria-hidden="true"
          />
        )}
        <h2 className="truncate text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
          {title}
        </h2>
      </div>
      {aside ? (
        <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {aside}
        </span>
      ) : null}
      {children}
    </header>
  );
}

/**
 * One step in a numbered vertical list: a ringed node joined to the next by a
 * hairline, a bold title, a quiet sub-line and a tabular aside on the right.
 * The active step sits on a lavender well so the eye lands there first.
 */
export function StepRow({ marker, title, sub, subTone, aside, active, last, action, ...rest }) {
  const Body = rest.onClick ? 'button' : 'div';
  return (
    <li className="relative flex gap-3">
      {!last && (
        <span
          aria-hidden="true"
          className="absolute top-[38px] bottom-[-6px] left-[15px] w-px bg-[#e4e2f0] dark:bg-white/[0.09]"
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          'relative z-[1] mt-2.5 grid size-8 shrink-0 place-items-center rounded-full border bg-white text-[13px] font-bold tabular-nums transition-colors dark:bg-[#141319]',
          active
            ? 'border-[#5a63df] bg-[#eef0ff] text-[#4a52c9] shadow-[0_0_0_3px_rgba(90,99,223,0.12)] dark:bg-[#5a63df]/20 dark:text-[#c3c7ff]'
            : 'border-[#e4e2f0] text-slate-400 dark:border-white/10'
        )}
      >
        {marker}
      </span>
      <Body
        {...(Body === 'button' ? { type: 'button' } : {})}
        {...rest}
        className={cn(
          'mb-1.5 flex min-w-0 flex-1 items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150',
          Body === 'button' &&
            'hover:bg-[#f7f7fd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:hover:bg-white/[0.04]',
          active && 'bg-[#f2f2fb] hover:bg-[#f2f2fb] dark:bg-white/[0.06]'
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-slate-900 dark:text-white">
            {title}
          </span>
          {sub ? (
            <span
              className={cn(
                'mt-0.5 block truncate text-[12.5px] font-medium',
                active ? 'text-[#5a63df] dark:text-[#aab0ff]' : subTone || SECONDARY_TEXT
              )}
            >
              {sub}
            </span>
          ) : null}
        </span>
        {aside ? (
          <span className="shrink-0 pt-0.5 font-mono text-[12px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
            {aside}
          </span>
        ) : null}
        {action}
      </Body>
    </li>
  );
}
