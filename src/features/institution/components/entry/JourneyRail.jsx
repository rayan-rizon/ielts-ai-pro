import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { MICRO } from '@/features/dashboard/components/primitives';
import { cn } from '@/lib/cn';
import { journeySteps } from './journeys';

function Marker({ index, state }) {
  if (state === 'done')
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--signal-ok))] text-white">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  return (
    <span
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold tabular-nums transition-colors',
        state === 'current'
          ? 'border-[#5a63df] bg-[#5a63df] text-white shadow-[0_0_0_3px_rgba(90,99,223,0.14)]'
          : 'border-slate-300 bg-white text-slate-600 dark:border-white/15 dark:bg-[#18181f] dark:text-slate-400'
      )}
    >
      {index + 1}
    </span>
  );
}

const stateOf = (index, current) =>
  index < current ? 'done' : index === current ? 'current' : 'next';

const LABEL_TONE = {
  current: 'text-[#4d56cf] dark:text-[#bfc3ff]',
  done: 'text-slate-500 dark:text-slate-400',
  next: 'text-slate-900 dark:text-slate-100',
};
const BAR_TONE = {
  done: 'bg-[rgb(var(--signal-ok))]',
  current: 'bg-[#5a63df]',
  next: 'bg-slate-200 dark:bg-white/10',
};

function StepStrip({ steps, current }) {
  return (
    <nav
      aria-label="Setup steps"
      className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 lg:hidden dark:border-white/[0.08] dark:bg-[#14131b]"
    >
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
        Step <span className="font-mono tabular-nums">{current + 1}</span> of{' '}
        <span className="font-mono tabular-nums">{steps.length}</span>
        <span className="text-slate-400"> · </span>
        <span className="text-slate-950 dark:text-slate-100">{steps[current]?.[0]}</span>
      </p>
      <div className="mt-2 flex gap-1.5" aria-hidden="true">
        {steps.map(([label], index) => (
          <span
            key={label}
            className={cn('h-1 flex-1 rounded-full', BAR_TONE[stateOf(index, current)])}
          />
        ))}
      </div>
    </nav>
  );
}

function Step({ label, detail, index, state, last }) {
  return (
    <li
      aria-current={state === 'current' ? 'step' : undefined}
      className="relative flex gap-3.5 pb-6 last:pb-0"
    >
      {!last && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute left-[13px] top-8 bottom-1 w-px',
            state === 'done' ? 'bg-[rgb(var(--signal-ok)/0.5)]' : 'bg-slate-200 dark:bg-white/10'
          )}
        />
      )}
      <Marker index={index} state={state} />
      <div className="min-w-0 pt-0.5">
        <p className={cn('text-[13.5px] font-bold', LABEL_TONE[state])}>{label}</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-400">
          {detail}
        </p>
      </div>
    </li>
  );
}

// Desktop: the white gradient-dotted setup panel beside the form. Phones: a compact strip above it.
export function JourneyRail({ journey = 'request', current = 0, context }) {
  const { title, steps } = journeySteps(journey, context);
  return (
    <>
      <StepStrip steps={steps} current={current} />
      <aside className="relative hidden flex-col justify-between gap-8 overflow-hidden rounded-[15px] border border-slate-200/90 bg-linear-to-b from-white via-[#fafafd] to-[#f1f2f8] p-7 text-slate-900 lg:flex dark:border-white/[0.07] dark:bg-none dark:bg-[#14131b] dark:text-slate-100">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(90,99,223,0.14)_1px,transparent_0)] bg-size-[18px_18px] [mask-image:radial-gradient(ellipse_95%_85%_at_70%_20%,black_30%,transparent_100%)] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-[radial-gradient(circle,rgba(90,99,223,0.09),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(90,99,223,0.15),transparent_70%)]"
        />
        <div className="relative z-10">
          <div className="flex items-center gap-2">
            <span className="h-3 w-[2.5px] rounded-full bg-[#5a63df]" aria-hidden="true" />
            <span className={cn(MICRO, 'text-slate-500 dark:text-slate-400')}>
              {journey === 'invite' ? 'Invitation setup' : 'Onboarding'}
            </span>
          </div>
          <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-950 dark:text-white">
            {title}
          </h2>
          <ol aria-label="How institution access works" className="mt-6">
            {steps.map(([label, detail], index) => (
              <Step
                key={label}
                label={label}
                detail={detail}
                index={index}
                state={stateOf(index, current)}
                last={index === steps.length - 1}
              />
            ))}
          </ol>
        </div>

        <div className="relative z-10 rounded-xl border border-slate-200/85 bg-white/85 px-3.5 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[#5a63df] dark:text-[#98a0ff]"
              aria-hidden="true"
            />
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {journey === 'invite'
                ? 'Your account stays linked only to this invitation.'
                : 'No card required to apply. You only pay if you buy student seats.'}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

export default JourneyRail;
