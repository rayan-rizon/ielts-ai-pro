import React from 'react';
import { CalendarClock } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Empty } from '@/features/dashboard/components/primitives';
import { CardHeader, PlanCard, SECONDARY_TEXT, StepRow } from './PlanCard';
import { formatMinutes, getFriendlyTaskTitle, getModuleStyle } from './dashboardUtils';
import { taskKey } from './studyPlanModel';

const rowDate = (date) =>
  date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const rangeLabel = (days) =>
  days.length
    ? `${days[0].date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${days
        .at(-1)
        .date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
    : null;

/** The week after this one, read as a short list. It is a draft until this week's results land. */
export default function NextWeekCard({ days, selectedKey, onSelect }) {
  const week = days.filter((day) => !day.isExamDay);
  const rows = week.flatMap((day) =>
    day.tasks.filter((task) => !task.is_optional).map((task) => ({ day, task }))
  );

  return (
    <PlanCard aria-label="Next week" className="gap-1">
      <CardHeader title="Next week" aside={rangeLabel(week)} />
      {rows.length === 0 ? (
        <Empty
          icon={CalendarClock}
          title="Not planned yet"
          message="Next week is planned from this week's results."
        />
      ) : (
        <>
          <ul className="mt-2 flex flex-col">
            {rows.map(({ day, task }, index) => {
              const style = getModuleStyle(task.module);
              const key = taskKey(task);
              const minutes = formatMinutes(
                Number(task.estimated_time || task.estimated_minutes || 0)
              );
              return (
                <StepRow
                  key={key}
                  marker={index + 1}
                  title={getFriendlyTaskTitle(task)}
                  sub={`${style.label} · ${minutes}`}
                  aside={rowDate(day.date)}
                  active={key === selectedKey}
                  last={index === rows.length - 1}
                  aria-pressed={key === selectedKey}
                  onClick={() => onSelect(task)}
                />
              );
            })}
          </ul>
          <p className={cn('mt-auto pt-2 text-[11px] leading-relaxed', SECONDARY_TEXT)}>
            A draft until this week's results are in.
          </p>
        </>
      )}
    </PlanCard>
  );
}
