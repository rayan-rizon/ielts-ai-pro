import React, { useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { DayPicker } from 'react-day-picker';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { createDayButton } from '@/components/ui/calendarDayButton';
import { FIELD } from '../entry/AuthFields';
import { examDateLabel, fromIsoDate, toIsoDate } from '../../services/examDates';

const QUICK = [
  ['In 1 month', 1],
  ['In 2 months', 2],
  ['In 3 months', 3],
];

function monthsAhead(months) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setMonth(date.getMonth() + months);
  return date;
}

const DAY =
  'h-9 w-9 rounded-lg text-[13px] font-medium text-foreground transition-colors hover:bg-[#5a63df]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] disabled:pointer-events-none';

// The calendar, styled as part of the panel: Learner Panel surface, accent for the chosen day.
const NAV_BUTTON =
  'absolute top-0 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[#f1f0fa] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] aria-disabled:pointer-events-none aria-disabled:opacity-30 dark:hover:bg-white/5';

const CLASS_NAMES = {
  months: 'relative flex w-fit',
  month: 'space-y-3',
  month_caption: 'relative flex h-8 items-center justify-center',
  caption_label: 'text-sm font-bold text-foreground',
  button_previous: cn(NAV_BUTTON, 'left-0'),
  button_next: cn(NAV_BUTTON, 'right-0'),
  month_grid: 'w-full border-collapse',
  weekdays: 'flex',
  weekday: 'w-9 text-[11px] font-semibold text-muted-foreground',
  week: 'mt-1 flex w-full',
  day: 'p-0 text-center',
  day_button: DAY,
};

const ExamDayButton = createDayButton({
  selected:
    '!bg-[#5a63df] !text-white hover:!bg-[#4d55c7] font-bold shadow-[0_1px_2px_rgba(40,40,120,0.25)]',
  today: 'ring-1 ring-inset ring-[#5a63df]/50 font-bold',
  outside: 'text-muted-foreground/40',
  disabled: 'text-muted-foreground/30 line-through decoration-transparent',
});

function CalendarChevron({ orientation }) {
  const Icon = orientation === 'left' ? ChevronLeft : ChevronRight;
  return <Icon className="h-4 w-4" />;
}

function Trigger({ value, open }) {
  const date = fromIsoDate(value);
  return (
    <PopoverPrimitive.Trigger
      type="button"
      aria-label={date ? `Exam date, ${examDateLabel(value)}` : 'Choose an exam date'}
      className={cn(
        FIELD,
        'flex h-9 items-center gap-2 text-left',
        open && 'border-[#5a63df] ring-3 ring-[#5a63df]/15'
      )}
    >
      <CalendarDays className="h-4 w-4 shrink-0 text-[#5a63df]" aria-hidden="true" />
      <span className={cn('truncate', !date && 'text-slate-400')}>
        {date ? examDateLabel(value) : 'Choose a date'}
      </span>
    </PopoverPrimitive.Trigger>
  );
}

function QuickPicks({ onPick }) {
  return (
    <div className="flex gap-1.5 border-b border-[#eceafa] pb-3 dark:border-white/[0.07]">
      {QUICK.map(([label, months]) => (
        <button
          key={months}
          type="button"
          onClick={() => onPick(monthsAhead(months))}
          className="h-7 flex-1 rounded-md border border-[#e4e2f0] bg-white text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#5a63df]/50 hover:text-[#4d56cf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Exam date field: a branded calendar instead of the browser's own, past days turned off.
export function ExamDatePicker({ id, value, onChange }) {
  const [open, setOpen] = useState(false);
  const selected = fromIsoDate(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const choose = (date) => {
    onChange(date ? toIsoDate(date) : '');
    if (date) setOpen(false);
  };
  return (
    <div id={id} className="flex items-center gap-1">
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <Trigger value={value} open={open} />
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-50 w-[19rem] origin-(--radix-popover-content-transform-origin) rounded-2xl border border-[#e4e2f0] bg-white p-3 text-foreground shadow-[0_18px_40px_-18px_rgba(40,40,90,0.35)] outline-none duration-150 ease-smooth-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-1 dark:border-white/10 dark:bg-[#16151d]"
          >
            <QuickPicks onPick={choose} />
            <DayPicker
              mode="single"
              selected={selected}
              onSelect={choose}
              defaultMonth={selected || today}
              startMonth={today}
              disabled={{ before: today }}
              showOutsideDays
              weekStartsOn={0}
              autoFocus
              className="pt-3"
              classNames={CLASS_NAMES}
              components={{ DayButton: ExamDayButton, Chevron: CalendarChevron }}
            />
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
      {selected && (
        <button
          type="button"
          aria-label="Clear exam date"
          onClick={() => onChange('')}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[#f1f0fa] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:hover:bg-white/5"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
