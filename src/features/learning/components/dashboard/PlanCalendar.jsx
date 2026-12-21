import React, { useMemo, useState } from 'react';
import { Check, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { CARD, INSET, SECONDARY_TEXT } from './PlanCard';
import { formatMinutes, getFriendlyTaskTitle, getModuleStyle } from './dashboardUtils';
import { buildMonthGrid, getPlanMonths, taskKey } from './studyPlanModel';

const taskMinutes = (task) => Number(task?.estimated_time || task?.estimated_minutes || 0);

const weekday = (date) => date.toLocaleDateString(undefined, { weekday: 'short' });
const shortDate = (dateKey) =>
  new Date(`${dateKey}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// A day with sessions is a tile; a rest day sinks into a quiet well.
const COLUMN =
  'flex flex-col rounded-xl @min-[540px]/week:min-h-[150px] @min-[860px]/week:min-h-[200px] border border-[#ebeaf7] bg-[#fbfbfe] transition-colors duration-150 dark:border-white/[0.07] dark:bg-white/[0.04]';
const HATCH = 'border-transparent bg-[#f4f3fb] dark:border-transparent dark:bg-white/[0.025]';

function TaskBlock({ task, selected, draggable, onSelect, onDragStart, onDragEnd }) {
  const Icon = getModuleStyle(task.module).icon;
  const done = Boolean(task.is_completed);

  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={() => onSelect(task)}
      aria-pressed={selected}
      className={cn(
        'group relative flex w-full min-w-0 flex-col gap-2 rounded-lg border border-[#e4e2f0] bg-white p-2.5 text-left select-none touch-manipulation shadow-[0_1px_2px_rgb(30_27_75/0.04)] transition-[transform,box-shadow,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/[0.07] dark:bg-white/[0.07] dark:shadow-none [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[0_4px_12px_rgb(30_27_75/0.09)] dark:[@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/[0.1] dark:[@media(hover:hover)_and_(pointer:fine)]:hover:shadow-none',
        selected && 'ring-1 ring-[#5a63df] dark:ring-[#8f97ff]',
        draggable && 'cursor-grab',
        done && 'bg-transparent opacity-60 shadow-none dark:bg-transparent'
      )}
    >
      <span className="flex items-center justify-between gap-1.5">
        <span
          className={cn(
            'flex min-w-0 items-center gap-1.5 text-[11px] font-semibold',
            SECONDARY_TEXT
          )}
        >
          <Icon
            className="h-3.5 w-3.5 shrink-0 text-[#5a63df] dark:text-[#afb5ff]"
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span className="truncate">{getModuleStyle(task.module).label}</span>
        </span>
        {done && (
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[rgb(var(--signal-ok))] text-white">
            <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-label="Done" />
          </span>
        )}
      </span>
      <span
        className={cn(
          'text-xs font-semibold leading-snug tracking-tight text-slate-900 break-words dark:text-white',
          done &&
            'font-medium text-slate-500 line-through decoration-slate-400/60 dark:text-slate-400'
        )}
      >
        {getFriendlyTaskTitle(task)}
      </span>
      <span
        className={cn(
          NUM,
          'mt-auto flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[10px]',
          SECONDARY_TEXT
        )}
      >
        <Clock className="h-2.5 w-2.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
        <span>{formatMinutes(taskMinutes(task))}</span>
        {task.is_optional && <span className="opacity-80">· optional</span>}
      </span>
    </button>
  );
}

function PlanDay({ day, today, selectedKey, canReschedule, drag, onSelect, onDrop }) {
  const isToday = day.dateKey === today;
  const unplanned = day.inPlan === false && day.tasks.length === 0 && !day.isExamDay;
  const over = drag.overKey === day.dateKey;

  return (
    <div
      onDragOver={(event) => {
        if (!drag.key) return;
        event.preventDefault();
        drag.setOver(day.dateKey);
      }}
      onDragLeave={() => drag.setOver(null)}
      onDrop={(event) => {
        event.preventDefault();
        onDrop(day);
      }}
      className={cn(
        COLUMN,
        !day.tasks.length && HATCH,
        // On phones and narrow containers each day is an agenda row: date on the left,
        // full-width sessions beside it; a day without sessions is one short line.
        '@max-[539px]/week:flex-row',
        !day.tasks.length && '@max-[539px]/week:items-center',
        isToday && 'border-[#d5d8fb] bg-white dark:border-[#8f97ff]/30 dark:bg-white/[0.06]',
        over &&
          'border-[#5a63df] bg-[#5a63df]/[0.12] dark:border-[#8f97ff] dark:bg-[#8f97ff]/[0.16]'
      )}
    >
      <header
        className={cn(
          'flex w-16 shrink-0 flex-col items-start gap-0.5 px-2.5 py-2.5 @min-[540px]/week:w-auto @min-[540px]/week:justify-between @min-[540px]/week:gap-1 @min-[540px]/week:pb-1.5',
          !day.tasks.length &&
            '@max-[539px]/week:w-auto @max-[539px]/week:flex-row @max-[539px]/week:items-center @max-[539px]/week:gap-2'
        )}
      >
        <span className={cn('text-[10px] font-bold uppercase tracking-[0.08em]', SECONDARY_TEXT)}>
          {isToday ? 'Today' : weekday(day.date)}
        </span>
        <span
          className={cn(
            NUM,
            'flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm font-bold',
            isToday ? 'bg-[#5a63df] text-white' : ''
          )}
        >
          {day.date.getDate()}
        </span>
      </header>
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-1.5 px-2 pb-2 @max-[539px]/week:pt-2 @max-[539px]/week:pl-0',
          !day.tasks.length &&
            '@max-[539px]/week:items-end @max-[539px]/week:py-2 @max-[539px]/week:pr-3'
        )}
      >
        {day.tasks.map((task) => (
          <TaskBlock
            key={taskKey(task)}
            task={task}
            selected={taskKey(task) === selectedKey}
            draggable={canReschedule && Boolean(task.id) && !task.is_completed}
            onSelect={onSelect}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', taskKey(task));
              drag.setKey(taskKey(task));
            }}
            onDragEnd={() => {
              drag.setKey(null);
              drag.setOver(null);
            }}
          />
        ))}
        {!day.tasks.length && (
          <p
            className={cn(
              'm-auto px-1 py-3 text-center text-[11px] @max-[539px]/week:mr-0 @max-[539px]/week:py-0',
              day.isExamDay ? 'font-semibold text-[#5a63df] dark:text-[#afb5ff]' : SECONDARY_TEXT
            )}
          >
            {day.isExamDay ? 'Exam day' : unplanned ? 'Not planned yet' : 'Rest day'}
          </p>
        )}
      </div>
    </div>
  );
}

const MODULE_LABEL = (module) => getModuleStyle(module).label;

function HistoryDay({ day }) {
  const missed = day.status === 'missed';
  return (
    <div
      className={cn(
        COLUMN,
        day.status === 'rest' && HATCH,
        missed &&
          'border-[rgb(var(--signal-fault)/0.4)] bg-[rgb(var(--signal-fault)/0.06)] dark:bg-[rgb(var(--signal-fault)/0.08)]'
      )}
    >
      <header className="flex items-center justify-between px-2.5 pb-1.5 pt-2.5 @min-[540px]/week:flex-col @min-[540px]/week:items-start @min-[540px]/week:gap-1">
        <span className={cn('text-[10px] font-bold uppercase tracking-[0.08em]', SECONDARY_TEXT)}>
          {weekday(new Date(`${day.dateKey}T12:00:00`))}
        </span>
        <span className={cn(NUM, 'text-sm font-bold')}>
          {new Date(`${day.dateKey}T12:00:00`).getDate()}
        </span>
      </header>
      <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2">
        {day.status === 'practised' && (
          <div className="grid gap-1 rounded-lg border border-[#ebeaf7] bg-white p-2.5 dark:border-white/10 dark:bg-white/[0.035]">
            <span className="flex items-center gap-1 text-xs font-semibold text-[rgb(var(--signal-ok))]">
              <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
              Practised
            </span>
            <span className="text-[11px] font-semibold leading-snug text-slate-700 dark:text-slate-200">
              {[...new Set(day.modules)].map(MODULE_LABEL).join(', ') || 'Plan activity'}
            </span>
            {day.minutes > 0 && (
              <span className={cn(NUM, 'text-[11px]', SECONDARY_TEXT)}>
                {formatMinutes(day.minutes)}
              </span>
            )}
          </div>
        )}
        {missed && (
          <div className="grid gap-0.5 p-1">
            <span className="text-xs font-bold text-[rgb(var(--signal-fault))]">No practice</span>
            <span className={cn(NUM, 'text-[11px]', SECONDARY_TEXT)}>
              {formatMinutes(day.capacity)} set aside
            </span>
          </div>
        )}
        {day.status === 'rest' && (
          <p className={cn('m-auto px-1 py-3 text-center text-[11px]', SECONDARY_TEXT)}>Rest day</p>
        )}
      </div>
    </div>
  );
}

const NAV_BUTTON =
  'flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[#e4e2f0] bg-white text-slate-700 select-none touch-manipulation transition-[transform,border-color,color] duration-150 hover:border-[#5a63df] hover:text-[#5a63df] active:scale-[0.95] disabled:pointer-events-none disabled:opacity-40 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-[#8f97ff] dark:hover:text-[#afb5ff]';

const WEEK = 7;
const chunk = (items, size) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );
const minutesOf = (task) => Number(task?.estimated_time || task?.estimated_minutes || 0);
const HISTORY_PAGE = -1;

/** Counts for the days on screen, main tasks only. */
const summarizeDays = (days) => {
  const main = days.flatMap((day) => day.tasks).filter((task) => !task.is_optional);
  const done = main.filter((task) => task.is_completed);
  return {
    done: done.length,
    total: main.length,
    doneMinutes: done.reduce((sum, task) => sum + minutesOf(task), 0),
    plannedMinutes: main.reduce((sum, task) => sum + minutesOf(task), 0),
  };
};

const pageOfTask = (pages, selectedKey) => {
  const index = pages.findIndex((page) =>
    page.some((day) => day.tasks.some((task) => taskKey(task) === selectedKey))
  );
  return Math.max(0, index);
};

const rangeLabel = (days) => `${shortDate(days[0].dateKey)} – ${shortDate(days.at(-1).dateKey)}`;

function historyCaption(historyDays) {
  const practised = historyDays.filter((day) => day.status === 'practised').length;
  const skipped = historyDays.filter((day) => day.status === 'missed').length;
  return `${practised} practised · ${skipped} skipped`;
}

function planFooter({ canReschedule, pageCount, endsAtExam }) {
  const parts = ['Grey days are rest days.'];
  if (canReschedule) parts.push('Drag a session to another day, or use Move to.');
  if (endsAtExam) parts.push('The plan ends the day before your exam.');
  else if (pageCount > 1) parts.push('Later weeks are planned on your latest results.');
  return parts.join(' ');
}

const monthName = (monthKey) =>
  new Date(`${monthKey}T12:00:00`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

const WEEKDAYS = [
  ['Mon', 'M'],
  ['Tue', 'T'],
  ['Wed', 'W'],
  ['Thu', 'T'],
  ['Fri', 'F'],
  ['Sat', 'S'],
  ['Sun', 'S'],
];

const CELL_BASE =
  'relative flex min-h-[48px] flex-col rounded-xl transition-colors duration-150 sm:min-h-[100px] sm:gap-1.5 sm:p-2';

const fullDayLabel = (dateKey, todayKey) => {
  const date = new Date(`${dateKey}T12:00:00`);
  const label = date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return dateKey === todayKey ? `Today · ${label}` : label;
};

function MonthChip({ task, selected, onSelect }) {
  const done = Boolean(task.is_completed);
  const Icon = getModuleStyle(task.module).icon;
  const minutes = taskMinutes(task);

  return (
    <button
      type="button"
      onClick={() => onSelect(task)}
      aria-pressed={selected}
      title={getFriendlyTaskTitle(task)}
      className={cn(
        'group/chip hidden w-full min-w-0 gap-0.5 rounded-lg border px-1.5 py-1 text-left select-none touch-manipulation transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] sm:grid',
        selected
          ? 'border-[#5a63df]/40 bg-[#5a63df]/[0.1] ring-1 ring-[#5a63df] dark:border-[#8f97ff]/40 dark:bg-[#8f97ff]/[0.18] dark:ring-[#8f97ff]'
          : 'border-[#ebeaf7] bg-[#f7f6fc] dark:border-white/[0.06] dark:bg-white/[0.06] [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#d5d8fb] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#efeeff] dark:[@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/[0.11]',
        done && 'opacity-55'
      )}
    >
      <span
        className={cn(
          'line-clamp-2 text-[11px] font-semibold leading-tight text-slate-800 dark:text-slate-100',
          done && 'line-through'
        )}
      >
        {getFriendlyTaskTitle(task)}
      </span>
      <span className={cn(NUM, 'flex items-center gap-1 text-[10px]', SECONDARY_TEXT)}>
        <Icon
          className="h-2.5 w-2.5 shrink-0 text-[#5a63df] dark:text-[#afb5ff]"
          aria-hidden="true"
        />
        {minutes ? `${minutes}m` : ''}
        {done && (
          <Check
            className="ml-auto h-2.5 w-2.5 text-[rgb(var(--signal-ok))]"
            strokeWidth={3.5}
            aria-label="Done"
          />
        )}
      </span>
    </button>
  );
}

function MobileCellDots({ cell }) {
  const missed = cell.status === 'missed';
  const practised = cell.status === 'practised';
  const dots = cell.tasks.slice(0, 3);
  const extra = cell.tasks.length - dots.length;

  return (
    <span
      className="mt-0.5 flex h-2 items-center justify-center gap-1 sm:hidden"
      aria-hidden="true"
    >
      {missed && <span className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--signal-fault))]" />}
      {practised && <span className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--signal-ok))]" />}
      {!missed && !practised && cell.isExamDay && (
        <span className="h-1.5 w-1.5 rotate-45 rounded-[1px] bg-[#5a63df] dark:bg-[#8f97ff]" />
      )}
      {dots.map((task) => (
        <span
          key={taskKey(task)}
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            task.is_completed ? 'bg-[rgb(var(--signal-ok))]' : 'bg-[#5a63df] dark:bg-[#8f97ff]'
          )}
        />
      ))}
      {extra > 0 && <span className="text-[8px] font-bold leading-none text-[#5a63df]">+</span>}
    </span>
  );
}

function MonthCell({ cell, selectedKey, isMobileActive, onSelect, onActivateDay }) {
  if (!cell.dateKey) {
    return (
      <div
        aria-hidden="true"
        className="rounded-xl bg-[#f4f3fb]/45 dark:bg-white/[0.015] max-sm:bg-transparent"
      />
    );
  }
  const missed = cell.status === 'missed';
  const practised = cell.status === 'practised';
  const past = Boolean(cell.status) || (!cell.isToday && cell.dateKey < cell.todayKey);

  return (
    <div
      className={cn(
        CELL_BASE,
        // Desktop container styling
        past
          ? 'sm:bg-[#f7f6fc] sm:dark:bg-white/[0.02]'
          : 'sm:border sm:border-[#e4e2f0] sm:bg-white sm:dark:border-white/[0.07] sm:dark:bg-white/[0.03]',
        cell.isToday &&
          'sm:border-[#c8cdfb] sm:bg-[#5a63df]/[0.06] sm:dark:border-[#8f97ff]/35 sm:dark:bg-[#8f97ff]/[0.1]',
        missed && 'sm:border-transparent sm:bg-[rgb(var(--signal-fault)/0.07)]',
        cell.isExamDay && 'sm:border-[#5a63df]/25 sm:bg-[#5a63df]/[0.08] sm:dark:bg-[#8f97ff]/[0.1]'
      )}
    >
      {/* Mobile: full-cell accessible tap target selecting the day's agenda */}
      <button
        type="button"
        onClick={() => onActivateDay(cell.dateKey)}
        aria-pressed={isMobileActive}
        aria-label={`${fullDayLabel(cell.dateKey, cell.todayKey)}${cell.tasks.length ? `, ${cell.tasks.length} session${cell.tasks.length === 1 ? '' : 's'}` : ''}${missed ? ', skipped' : practised ? ', practised' : cell.isExamDay ? ', exam day' : ''}`}
        className={cn(
          'flex min-h-[48px] w-full flex-col items-center justify-center rounded-xl py-1 select-none touch-manipulation transition-[transform,background-color] duration-150 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] sm:hidden',
          isMobileActive &&
            !cell.isToday &&
            'bg-[#5a63df]/[0.1] ring-1 ring-[#5a63df]/60 dark:bg-[#8f97ff]/[0.18] dark:ring-[#8f97ff]/70',
          isMobileActive && cell.isToday && 'bg-[#5a63df]/[0.08] dark:bg-[#8f97ff]/[0.12]'
        )}
      >
        <span
          className={cn(
            NUM,
            'flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold leading-none',
            cell.isToday
              ? 'bg-[#5a63df] text-white'
              : isMobileActive
                ? 'font-bold text-[#4a52c9] dark:text-[#c7ccff]'
                : past
                  ? 'text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
          )}
        >
          {cell.day}
        </span>
        <MobileCellDots cell={cell} />
      </button>

      {/* Desktop: classic spacious day header + session chips */}
      <div className="hidden items-center justify-between gap-1 sm:flex">
        <span
          className={cn(
            NUM,
            'flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12.5px] font-semibold leading-none',
            cell.isToday
              ? 'bg-[#5a63df] text-white'
              : past
                ? 'text-slate-400 dark:text-slate-500'
                : 'text-slate-800 dark:text-slate-100'
          )}
        >
          {cell.day}
        </span>
        {missed && (
          <span className="rounded-md bg-[rgb(var(--signal-fault)/0.12)] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[rgb(var(--signal-fault))]">
            Skipped
          </span>
        )}
        {practised && (
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[rgb(var(--signal-ok)/0.14)] text-[rgb(var(--signal-ok))]">
            <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-label="Practised" />
          </span>
        )}
        {cell.isExamDay && (
          <span className="rounded-md bg-[#5a63df]/12 px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[#4a52c9] dark:text-[#afb5ff]">
            Exam
          </span>
        )}
      </div>
      {cell.tasks.map((task) => (
        <MonthChip
          key={taskKey(task)}
          task={task}
          selected={taskKey(task) === selectedKey}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function MobileAgendaPreview({ cell, todayKey, selectedKey, onSelect }) {
  if (!cell || !cell.dateKey) return null;
  const missed = cell.status === 'missed';
  const practised = cell.status === 'practised';
  const count = cell.tasks.length;

  return (
    <div className="border-t border-[#ebeaf7] bg-[#fbfbfe] px-3 py-3 dark:border-white/[0.07] dark:bg-white/[0.025] sm:hidden">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-bold tracking-tight text-slate-900 dark:text-white">
          {fullDayLabel(cell.dateKey, todayKey)}
        </h3>
        <span
          className={cn(
            NUM,
            'rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
            missed
              ? 'bg-[rgb(var(--signal-fault)/0.12)] text-[rgb(var(--signal-fault))]'
              : practised
                ? 'bg-[rgb(var(--signal-ok)/0.14)] text-[rgb(var(--signal-ok))]'
                : cell.isExamDay
                  ? 'bg-[#5a63df]/12 text-[#4a52c9] dark:text-[#afb5ff]'
                  : 'bg-[#efedf6] text-slate-600 dark:bg-white/[0.08] dark:text-slate-300'
          )}
        >
          {cell.isExamDay
            ? 'Exam day'
            : missed
              ? 'Skipped'
              : practised
                ? 'Practised'
                : count
                  ? `${count} session${count === 1 ? '' : 's'}`
                  : 'Rest day'}
        </span>
      </div>

      {count > 0 ? (
        <div className="flex flex-col gap-2">
          {cell.tasks.map((task) => (
            <TaskBlock
              key={taskKey(task)}
              task={task}
              selected={taskKey(task) === selectedKey}
              draggable={false}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <p className={cn('text-xs leading-relaxed', SECONDARY_TEXT)}>
          {cell.isExamDay
            ? 'Your scheduled exam day.'
            : missed
              ? 'Study time was set aside on this day with no scored practice.'
              : practised
                ? 'You completed scored practice on this day.'
                : 'No sessions scheduled. Enjoy the rest day.'}
        </p>
      )}
    </div>
  );
}

function MonthView({ monthKey, days, historyDays, todayKey, selectedKey, onSelect }) {
  const grid = useMemo(
    () => buildMonthGrid({ monthKey, days, historyDays, todayKey }),
    [monthKey, days, historyDays, todayKey]
  );
  const cells = useMemo(() => grid.flat().filter((cell) => cell.dateKey), [grid]);
  const defaultDateKey = useMemo(() => {
    const selectedCell = cells.find((c) => c.tasks.some((t) => taskKey(t) === selectedKey));
    if (selectedCell) return selectedCell.dateKey;
    if (cells.some((c) => c.dateKey === todayKey)) return todayKey;
    return cells.find((c) => c.tasks.length > 0)?.dateKey || cells[0]?.dateKey || null;
  }, [cells, selectedKey, todayKey]);

  const [activeDateKey, setActiveDateKey] = useState(defaultDateKey);
  const activeCell =
    cells.find((c) => c.dateKey === activeDateKey) ||
    cells.find((c) => c.dateKey === defaultDateKey);

  return (
    <div className="flex flex-col">
      <div className="p-2.5 sm:p-3">
        <div className="mb-1.5 grid grid-cols-7 gap-1 sm:gap-1.5">
          {WEEKDAYS.map(([full, short]) => (
            <span
              key={full}
              className={cn(
                'px-1 text-center text-[10px] font-bold uppercase tracking-[0.06em] sm:text-left',
                SECONDARY_TEXT
              )}
            >
              <span className="sm:hidden">{short}</span>
              <span className="max-sm:hidden">{full}</span>
            </span>
          ))}
        </div>
        <div className="grid gap-1 sm:gap-1.5">
          {grid.map((week, index) => (
            <div key={index} className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {week.map((cell, column) => (
                <MonthCell
                  key={cell.dateKey || `blank-${index}-${column}`}
                  cell={{ ...cell, todayKey }}
                  selectedKey={selectedKey}
                  isMobileActive={cell.dateKey === activeCell?.dateKey}
                  onSelect={onSelect}
                  onActivateDay={setActiveDateKey}
                />
              ))}
            </div>
          ))}
        </div>

        {/* Quiet dot legend on mobile so indicators are self-explanatory */}
        <div
          className={cn(
            'mt-2.5 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[10.5px] font-medium sm:hidden',
            SECONDARY_TEXT
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#8f97ff]"
              aria-hidden="true"
            />
            Planned
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--signal-ok))]"
              aria-hidden="true"
            />
            Done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--signal-fault))]"
              aria-hidden="true"
            />
            Skipped
          </span>
        </div>
      </div>

      <MobileAgendaPreview
        cell={activeCell}
        todayKey={todayKey}
        selectedKey={selectedKey}
        onSelect={onSelect}
      />
    </div>
  );
}

/**
 * The page's working surface. Week shows the plan seven days at a time, with the
 * last 7 days of real practice one step back; Month shows the whole plan at once.
 * A skipped study day reads as skipped rather than disappearing.
 */
export default function PlanCalendar({
  days,
  historyDays,
  todayKey,
  selectedKey,
  canReschedule,
  onSelect,
  onReschedule,
}) {
  const pages = useMemo(() => chunk(days, WEEK), [days]);
  const months = useMemo(() => getPlanMonths(days, todayKey), [days, todayKey]);
  const [view, setView] = useState('week');
  const [page, setPage] = useState(() => pageOfTask(pages, selectedKey));
  const [monthIndex, setMonthIndex] = useState(0);
  const [motion, setMotion] = useState({ shift: 0, lift: 4 });
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);
  const inMonth = view === 'month';
  const inHistory = !inMonth && page === HISTORY_PAGE;
  const pageIndex = Math.min(Math.max(page, 0), pages.length - 1);
  const visible = pages[pageIndex];
  const totals = summarizeDays(inMonth ? days : visible);
  const endsAtExam = Boolean(days.at(-1)?.isExamDay);
  const monthPos = Math.min(monthIndex, months.length - 1);

  const switchView = (next) => {
    if (next === view) return;
    setMotion({ shift: 0, lift: 6 });
    setView(next);
  };

  const step = (direction) => {
    setMotion({ shift: direction * 14, lift: 0 });
    if (inMonth)
      return setMonthIndex(Math.min(Math.max(monthPos + direction, 0), months.length - 1));
    setPage(Math.min(Math.max(page + direction, HISTORY_PAGE), pages.length - 1));
  };
  const canBack = inMonth ? monthPos > 0 : page > HISTORY_PAGE;
  const canForward = inMonth ? monthPos < months.length - 1 : page < pages.length - 1;
  const backLabel = inMonth ? 'Previous month' : page === 0 ? 'Show last 7 days' : 'Previous week';

  const handleDrop = (day) => {
    const key = dragKey;
    setDragKey(null);
    setOverKey(null);
    if (day.isExamDay) return;
    const task = days.flatMap((item) => item.tasks).find((item) => taskKey(item) === key);
    if (task && task.scheduled_date !== day.dateKey) onReschedule(task, day.dateKey);
  };

  let title;
  if (inMonth) title = monthName(months[monthPos]);
  else title = rangeLabel(inHistory ? historyDays : visible);

  return (
    <section className={cn(CARD, 'flex h-full min-w-0 flex-col')} aria-label="Study calendar">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-[#eceafa] px-3.5 py-3 dark:border-white/[0.07]">
        <div
          className={cn('relative inline-grid grid-cols-2 rounded-[10px] p-[3px]', INSET)}
          role="group"
          aria-label="Calendar view"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-lg bg-white shadow-[0_0_0_1px_#e4e2f0] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-white/10 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.12)]"
            style={{ transform: `translateX(${inMonth ? '100%' : '0%'})` }}
          />
          {[
            ['week', 'Week'],
            ['month', 'Month'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => switchView(id)}
              className={cn(
                'relative z-10 h-8 sm:h-7 min-w-[68px] rounded-lg px-3 text-xs font-semibold select-none touch-manipulation transition-colors duration-200',
                view === id
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={NAV_BUTTON}
            aria-label={backLabel}
            disabled={!canBack}
            onClick={() => step(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={NAV_BUTTON}
            aria-label={inMonth ? 'Next month' : 'Next week'}
            disabled={!canForward}
            onClick={() => step(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <h2 className="text-[15px] font-semibold tracking-tight">
          {title}
          {!inMonth && !inHistory && pages.length > 1 && (
            <span className={cn('ml-2 text-xs font-normal', SECONDARY_TEXT)}>
              Week {pageIndex + 1} of {pages.length}
            </span>
          )}
          {inHistory && (
            <span className={cn('ml-2 text-xs font-normal', SECONDARY_TEXT)}>Last 7 days</span>
          )}
        </h2>
        <p className={cn(NUM, 'ml-auto text-xs', SECONDARY_TEXT)}>
          {inHistory
            ? historyCaption(historyDays)
            : `${totals.done}/${totals.total} done · ${formatMinutes(totals.doneMinutes)} of ${formatMinutes(totals.plannedMinutes)}`}
        </p>
      </div>

      <div
        key={`${view}-${page}-${monthPos}`}
        className="animate-plan-view flex flex-1 flex-col"
        style={{ '--plan-shift': `${motion.shift}px`, '--plan-lift': `${motion.lift}px` }}
      >
        {inMonth ? (
          <MonthView
            monthKey={months[monthPos]}
            days={days}
            historyDays={historyDays}
            todayKey={todayKey}
            selectedKey={selectedKey}
            onSelect={onSelect}
          />
        ) : (
          // Agenda rows below 540px (all phones), 2-up at 540px, 4-up at 700px,
          // and full 7-day strip at 860px+ so titles never break mid-word or overflow.
          <div className="@container/week flex flex-1 flex-col">
            <div className="grid flex-1 grid-cols-1 gap-2 p-3 @min-[540px]/week:grid-cols-2 @min-[700px]/week:grid-cols-4 @min-[860px]/week:grid-cols-7">
              {inHistory
                ? historyDays.map((day) => <HistoryDay key={day.dateKey} day={day} />)
                : visible.map((day) => (
                    <PlanDay
                      key={day.dateKey}
                      day={day}
                      today={todayKey}
                      selectedKey={selectedKey}
                      canReschedule={canReschedule}
                      drag={{ key: dragKey, setKey: setDragKey, overKey, setOver: setOverKey }}
                      onSelect={onSelect}
                      onDrop={handleDrop}
                    />
                  ))}
            </div>
          </div>
        )}
      </div>

      <p className={cn('px-3.5 pb-3 text-[11px] leading-relaxed', SECONDARY_TEXT)}>
        {inHistory ? (
          'A skipped day is one where you set study time aside but did no scored practice.'
        ) : inMonth ? (
          `Showing your ${days.length - (endsAtExam ? 1 : 0)}-day plan${endsAtExam ? ', which ends the day before your exam' : ''}. Days before today show what you did.`
        ) : (
          <>
            {/* Phones cannot drag, so the short version points at Move to. */}
            <span className="sm:hidden">
              {canReschedule
                ? 'Tap a session, then Move to, to change its day.'
                : 'Grey days are rest days.'}
            </span>
            <span className="max-sm:hidden">
              {planFooter({ canReschedule, pageCount: pages.length, endsAtExam })}
            </span>
          </>
        )}
      </p>
    </section>
  );
}
