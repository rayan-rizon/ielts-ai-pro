import React from 'react';
import { m } from 'framer-motion';
import { ReiconCheck } from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import { EASE_OUT } from './pairedTheme';
import { STEPS, stepForRoom } from '../utils/flow';

function stepTone(done, now) {
  if (now) return 'bg-[#5a63df] text-white dark:bg-[#8f97ff] dark:text-[#14131a]';
  if (done) return 'bg-[rgb(var(--signal-ok)/0.12)] text-[rgb(var(--signal-ok))]';
  return 'bg-[#f0eff8] text-slate-500 dark:bg-white/[0.06] dark:text-slate-400';
}

function StepItem({ item, index, current }) {
  const done = index < current;
  const now = index === current;
  return (
    <li
      aria-current={now ? 'step' : undefined}
      className={cn(
        'relative flex min-w-0 items-center justify-center gap-2.5 px-3 py-3 sm:justify-start sm:px-5',
        index > 0 && 'border-l border-[#efeef6] dark:border-white/[0.05]'
      )}
    >
      <span
        className={cn(
          'grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold transition-colors duration-200',
          stepTone(done, now)
        )}
      >
        {done ? <ReiconCheck className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
      </span>
      <span className="sr-only min-w-0 sm:not-sr-only sm:block">
        <span
          className={cn(
            'block truncate text-[13px] font-bold leading-tight',
            now ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'
          )}
        >
          {item.label}
        </span>
        <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {done ? 'Done' : item.hint}
        </span>
      </span>
      {now && (
        <m.span
          layoutId="paired-step-indicator"
          aria-hidden="true"
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="absolute inset-x-0 bottom-0 h-[3px] bg-[#5a63df] dark:bg-[#8f97ff]"
        />
      )}
    </li>
  );
}

function resolveStep(step, room, state) {
  if (step !== undefined) return step;
  if (room) return stepForRoom(room);
  return stepForRoom(state ? { state, members: [{}, {}] } : null);
}

export default function SessionSteps({ step, room, state }) {
  const current = resolveStep(step, room, state);
  return (
    <ol
      aria-label="Session steps"
      className="grid grid-cols-4 border-t border-[#e4e2f0] bg-[#fcfcff] dark:border-white/[0.07] dark:bg-white/[0.015]"
    >
      {STEPS.map((item, index) => (
        <StepItem key={item.label} item={item} index={index} current={current} />
      ))}
    </ol>
  );
}
