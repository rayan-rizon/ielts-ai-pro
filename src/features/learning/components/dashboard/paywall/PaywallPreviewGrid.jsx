import React from 'react';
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
