import React from 'react';
import { Eye } from 'lucide-react';
import { m } from 'framer-motion';
import { FADE_UP } from '@/features/dashboard/components/primitives';
import PlanRunway from '../PlanRunway';
import PlanCalendar from '../PlanCalendar';
import NextWeekCard from '../NextWeekCard';
import { CardHeader, PlanCard, StepRow } from '../PlanCard';
import { SAMPLE_FOCUS_SKILLS } from './samplePlan';

const STATE_TONE = {
  'Needs work': 'text-amber-700 dark:text-amber-300',
  Review: 'text-emerald-700 dark:text-emerald-300',
};

const noop = () => {};

export function SampleRunway({ sample }) {
  const weekMinutes = sample.planDays
    .slice(0, 7)
    .flatMap((day) => day.tasks)
    .reduce((total, task) => total + Number(task.estimated_time || 0), 0);
  return (
    <m.div variants={FADE_UP}>
      <PlanRunway
        planDays={sample.planDays}
        phases={sample.phases}
        daysLeft={sample.daysLeft}
        examDate={sample.examDate}
        examDatePassed={false}
        plannedMinutes={weekMinutes}
        doneMinutes={0}
        selectedKey={sample.selectedKey}
        nextKey={sample.nextKey}
        onSelect={sample.select}
        onCustomize={noop}
      />
    </m.div>
  );
}

export function SampleCalendar({ sample }) {
  return (
    <m.div variants={FADE_UP} className="h-full min-w-0">
      <PlanCalendar
        days={sample.planDays}
        historyDays={[]}
        todayKey={sample.planDays[0]?.dateKey}
        selectedKey={sample.selectedKey}
        canReschedule={false}
        onSelect={sample.select}
        onReschedule={noop}
      />
    </m.div>
  );
}

function SampleFocusCard() {
  return (
    <PlanCard aria-label="What to improve" className="gap-1">
      <CardHeader title="What to improve" aside="From your scored answers" />
      <ul className="mt-2 flex flex-1 flex-col">
        {SAMPLE_FOCUS_SKILLS.map((skill, index) => (
          <StepRow
            key={skill.name}
            marker={index + 1}
            title={skill.name}
            sub={`${skill.module} · ${skill.state}`}
            subTone={STATE_TONE[skill.state]}
            active={index === 0}
            last={index === SAMPLE_FOCUS_SKILLS.length - 1}
          />
        ))}
      </ul>
    </PlanCard>
  );
}

export function SampleLowerRow({ sample }) {
  return (
    <m.div
      variants={FADE_UP}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-stretch gap-3 xl:grid-cols-2 [&>section]:h-full"
    >
      <NextWeekCard
        days={sample.planDays.slice(7, 14)}
        selectedKey={sample.selectedKey}
        onSelect={sample.select}
      />
      <SampleFocusCard />
    </m.div>
  );
}

/**
 * Holds the example plan so it can never be mistaken for the learner's own:
 * a labelled frame, dimmed, not clickable, and cut short with a fade, so the
 * offer beside it is the one thing on the page that asks for attention.
 */
export function ExampleFrame({ children }) {
  return (
    <m.section
      variants={FADE_UP}
      aria-label="Example study plan"
      className="relative overflow-hidden rounded-2xl border border-dashed border-[#c9cdf5] bg-[#f6f6fd] p-2 dark:border-white/15 dark:bg-white/[0.03]"
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-2 pb-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-bold text-[#4a52c9] dark:bg-white/[0.08] dark:text-[#afb5ff]">
          <Eye className="h-3 w-3" aria-hidden="true" />
          Example
        </span>
        A plan for another student. Yours replaces it after you upgrade.
      </p>
      <div
        inert
        aria-hidden="true"
        className="flex max-h-[560px] select-none flex-col gap-2 opacity-80 saturate-[0.8] max-lg:max-h-[460px]"
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-[#f6f6fd] dark:to-[#100f15]"
      />
    </m.section>
  );
}
