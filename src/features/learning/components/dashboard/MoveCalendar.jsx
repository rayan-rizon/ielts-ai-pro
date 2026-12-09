import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { getMoveBlock, shiftDateKey } from './studyPlanModel';
import { getMoveNote } from './planFlexibility';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

const monthStart = (dateKey) => `${dateKey.slice(0, 7)}-01`;
const shiftMonth = (key, delta) => {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1, 12));
  return date.toISOString().slice(0, 10);
};

function buildCells(monthKey) {
  const first = new Date(`${monthKey}T12:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7;
  const length = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length }, (_, index) => shiftDateKey(monthKey, index)),
  ];
}

/** "Pick a date" button + month popover. Days the task cannot move to are muted, not clickable. */
/**
 * Whether a day can take the task. Study time is a guide, so a rest day or a
 * longer day stays pickable with a note; only hard limits block it.
 */
function dayState({ task, dateKey, days, availability, todayKey }) {
  const current = dateKey === task.scheduled_date;
  if (current) return { current, blocked: false, title: 'Current day' };
  const reason = getMoveBlock({ task, dateKey, days, availability, todayKey });
  if (reason) return { current, blocked: true, title: reason };
  const note = getMoveNote({ task, dateKey, days, availability });
  return { current, blocked: false, title: note || undefined };
}

const dayClass = ({ current, blocked, noted, today }) =>
  cn(
    NUM,
    'flex h-8 items-center justify-center rounded-lg text-xs font-semibold transition-[transform,background-color,color] duration-150',
    current && 'bg-[#5a63df] text-white',
    blocked && 'cursor-not-allowed text-slate-300 dark:text-slate-600',
    noted &&
      'bg-[rgb(var(--signal-warn)/0.12)] text-[rgb(var(--signal-warn))] hover:bg-[rgb(var(--signal-warn)/0.2)] active:scale-95',
    !blocked &&
      !current &&
      !noted &&
      'text-slate-800 hover:bg-[#eceafc] hover:text-[#4a52c9] active:scale-95 dark:text-slate-100 dark:hover:bg-white/10',
    today && !current && 'ring-1 ring-inset ring-[#5a63df]/40'
  );

export default function MoveCalendar({ task, days, availability, todayKey, onPick }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthStart(todayKey));
  const rootRef = useRef(null);
  const popRef = useRef(null);
  const [place, setPlace] = useState(null);

  // The popover renders at the page root so a card that clips its overflow
  // (the session panel's animated frame does) can never cut it off.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const update = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 260;
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      const below = rect.bottom + 6;
      const height = popRef.current?.offsetHeight || 300;
      const top =
        below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below;
      setPlace({ top, left, width });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      const inside =
        rootRef.current?.contains(event.target) || popRef.current?.contains(event.target);
      if (event.type === 'keydown' ? event.key === 'Escape' : !inside) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const cells = useMemo(() => buildCells(month), [month]);
  const lastMonth = monthStart(shiftDateKey(todayKey, 30));
  const label = new Date(`${month}T12:00:00Z`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const navButton =
    'flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-[transform,background-color,color] duration-150 hover:bg-[#f1f0fb] hover:text-[#5a63df] active:scale-95 disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-white/10';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#e4e2f0] bg-white px-2 text-[11px] font-semibold text-slate-600 transition-[transform,border-color,color] duration-150 hover:border-[#5a63df] hover:text-[#5a63df] active:scale-[0.97] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
      >
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
        Pick a date
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="dialog"
            aria-label="Choose a day to move this task to"
            className="fixed z-50 w-[260px] origin-top-right rounded-xl border border-[#e4e2f0] bg-white p-3 shadow-[0_12px_32px_-12px_rgb(30_27_75/0.25)] dark:border-white/10 dark:bg-[#141319]"
            style={{
              animation: `move-cal-in 160ms ${EASE}`,
              top: place?.top ?? -9999,
              left: place?.left ?? -9999,
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{label}</p>
              <div className="flex">
                <button
                  type="button"
                  aria-label="Previous month"
                  className={navButton}
                  disabled={month <= monthStart(todayKey)}
                  onClick={() => setMonth(shiftMonth(month, -1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  className={navButton}
                  disabled={month >= lastMonth}
                  onClick={() => setMonth(shiftMonth(month, 1))}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {WEEKDAYS.map((name, index) => (
                <span key={index} className="py-1 text-[10px] font-semibold text-slate-400">
                  {name}
                </span>
              ))}
              {cells.map((dateKey, index) => {
                if (!dateKey) return <span key={`blank-${index}`} />;
                const { current, blocked, title } = dayState({
                  task,
                  dateKey,
                  days,
                  availability,
                  todayKey,
                });
                return (
                  <button
                    key={dateKey}
                    type="button"
                    aria-disabled={blocked || current}
                    aria-pressed={current}
                    title={title}
                    onClick={() => {
                      if (blocked || current) return;
                      onPick(dateKey);
                      setOpen(false);
                    }}
                    className={dayClass({
                      current,
                      blocked,
                      noted: Boolean(title) && !current && !blocked,
                      today: dateKey === todayKey,
                    })}
                  >
                    {Number(dateKey.slice(8))}
                  </button>
                );
              })}
            </div>

            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#eceafa] pt-2 text-[11px] text-slate-500 dark:border-white/[0.07] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600"
                  aria-hidden="true"
                />
                Not available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full bg-[rgb(var(--signal-warn))]"
                  aria-hidden="true"
                />
                Rest day or longer than usual, still allowed
              </span>
            </p>
          </div>,
          document.body
        )}
    </div>
  );
}
