import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker } from 'react-day-picker';

import { cn } from '@/lib/cn';
import { buttonVariants } from '@/components/ui/button';
import { createDayButton } from '@/components/ui/calendarDayButton';

const CalendarDayButton = createDayButton({
  range_start: 'day-range-start',
  range_end: 'day-range-end',
  selected:
    'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground',
  today: 'bg-accent text-accent-foreground',
  outside: 'day-outside text-muted-foreground',
  disabled: 'text-muted-foreground opacity-50',
  range_middle: 'bg-accent text-accent-foreground',
});

const CalendarChevron = ({ className, orientation }) => {
  const Icon = orientation === 'left' ? ChevronLeft : ChevronRight;
  return <Icon className={cn('h-4 w-4', className)} />;
};

function Calendar({ className, classNames, showOutsideDays = true, ...props }) {
  const navButton = cn(
    buttonVariants({ variant: 'outline' }),
    'absolute top-0 z-10 h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100'
  );
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn('p-3', className)}
      classNames={{
        months: 'relative flex w-fit flex-col gap-4 sm:flex-row',
        nav: 'absolute inset-x-0 top-0',
        month: 'space-y-4',
        month_caption: 'flex justify-center pt-1 relative items-center',
        caption_label: 'text-sm font-medium',
        button_previous: cn(navButton, 'left-1'),
        button_next: cn(navButton, 'right-1'),
        month_grid: 'w-full border-collapse space-y-1',
        weekdays: 'flex',
        weekday: 'text-muted-foreground rounded-md w-8 font-normal text-[0.8rem]',
        week: 'flex w-full mt-2',
        day: cn(
          'relative p-0 text-center text-sm focus-within:relative focus-within:z-20 aria-selected:bg-accent [&:has(.day-range-end)]:rounded-r-md',
          props.mode === 'range'
            ? '[&:has(.day-range-start)]:rounded-l-md first:aria-selected:rounded-l-md last:aria-selected:rounded-r-md'
            : 'aria-selected:rounded-md'
        ),
        day_button: cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0 font-normal'),
        hidden: 'invisible',
        ...classNames,
      }}
      components={{ DayButton: CalendarDayButton, Chevron: CalendarChevron }}
      {...props}
    />
  );
}
Calendar.displayName = 'Calendar';

export { Calendar };
