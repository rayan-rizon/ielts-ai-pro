import { DayButton } from 'react-day-picker';
import { cn } from '@/lib/cn';

/**
 * react-day-picker puts day states (selected, today, outside…) on the table
 * cell. Our calendars style the button inside it, so this maps each active
 * state to a class on the button. Create it once, at module level: a new
 * component on every render would drop keyboard focus.
 */
export function createDayButton(stateClasses) {
  return function CalendarDayButton({ className, modifiers, ...props }) {
    const active = Object.keys(stateClasses).filter((state) => modifiers[state]);
    return (
      <DayButton
        {...props}
        modifiers={modifiers}
        className={cn(
          className,
          active.map((state) => stateClasses[state])
        )}
      />
    );
  };
}
