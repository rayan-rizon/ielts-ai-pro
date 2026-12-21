import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { SECONDARY_TEXT } from './PlanCard';
import { formatMinutes, getFriendlyTaskTitle, getModuleStyle } from './dashboardUtils';
import { taskKey } from './studyPlanModel';
import { buildRunway } from './runwayModel';

const SKILLS = ['listening', 'reading', 'writing', 'speaking'];
const pct = (offset, span) => `${Math.min(100, Math.max(0, (offset / span) * 100))}%`;

const longDate = (date) =>
  date?.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = (date) => date?.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const keyDate = (dateKey) => new Date(`${dateKey}T12:00:00`);

/** Counts down onto the real number once; always ends on it, even in a background tab. */
function useCountIn(target) {
  const [value, setValue] = useState(target);
  const ran = useRef(false);
  useEffect(() => {
    // Count in once per visit; later changes (a new exam date) show straight away.
    if (ran.current || !Number.isFinite(target) || target <= 0) {
      setValue(target);
      return undefined;
    }
    ran.current = true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const from = target + 15;
    const duration = 750;
    let start = null;
    let frame = 0;
    const tick = (time) => {
      if (start === null) start = time;
      const progress = Math.min(1, (time - start) / duration);
      const eased = 1 - (1 - progress) ** 4;
      setValue(Math.round(from + (target - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    setValue(from);
    frame = requestAnimationFrame(tick);
    const settle = setTimeout(() => setValue(target), duration + 250);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      setValue(target);
    };
  }, [target]);
  return value;
}

function Countdown({ runway, daysLeft, examDate, examDatePassed, onCustomize }) {
  const shown = useCountIn(runway.hasExam ? daysLeft : NaN);
  return (
    <div className="paywall-surface relative isolate flex flex-col gap-1 px-4 py-4 sm:px-6 sm:py-5">
      <span
        aria-hidden="true"
        className="plan-runway-grid pointer-events-none absolute inset-0 -z-10"
      />
      {runway.hasExam ? (
        <>
          <p className="flex items-baseline gap-3 lg:flex-col lg:items-start lg:gap-0">
            <span
              className={cn(
                NUM,
                'text-[44px] font-semibold leading-[0.9] tracking-[-0.05em] text-[#3f47b8] sm:text-[56px] lg:text-[72px] dark:text-[#c3c7ff]'
              )}
            >
              <span className="sr-only">{daysLeft}</span>
              <span aria-hidden="true">{shown}</span>
            </span>
            <span className="plan-runway-rise text-[15px] font-extrabold tracking-tight text-slate-900 lg:mt-3 dark:text-white">
              days to your exam
            </span>
          </p>
          <p className="plan-runway-rise text-[13px] text-slate-600 dark:text-slate-300">
            {longDate(keyDate(String(examDate).slice(0, 10)))}
          </p>
        </>
      ) : (
        <div className="plan-runway-rise">
          <p className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            {examDatePassed ? 'Your exam date has passed' : 'No exam date yet'}
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            {examDatePassed
              ? 'Set your next exam date so the plan can count down to it.'
              : 'Add your exam date and the plan will count down to it.'}
          </p>
          <button
            type="button"
            onClick={onCustomize}
            className="mt-3 text-[13px] font-bold text-[#3f47b8] underline-offset-4 hover:underline dark:text-[#c3c7ff]"
          >
            Set exam date
          </button>
        </div>
      )}
      {runway.completedStages > 0 && (
        <div className="plan-runway-rise mt-auto flex items-center gap-2.5 border-t border-[#5a63df]/15 pt-3.5 lg:mt-auto">
          <span className="plan-runway-pop grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#5a63df] text-white">
            <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
          </span>
          <span className="text-xs leading-snug text-slate-600 dark:text-slate-300">
            <b className="block text-[13px] text-slate-900 dark:text-white">
              {runway.lastCompletedStage} done
            </b>
            Stage {runway.completedStages} of {runway.stageCount}
          </span>
        </div>
      )}
    </div>
  );
}

function RunwayDot({ session, span, index, selected, isNext, onSelect }) {
  const { task } = session;
  const style = getModuleStyle(task.module);
  const tip = `${shortDate(keyDate(session.dateKey))}, ${style.label}${session.thisWeek ? '' : ' (draft)'}`;
  return (
    <button
      type="button"
      data-tip={tip}
      aria-label={`${tip}: ${getFriendlyTaskTitle(task)}`}
      aria-pressed={selected}
      onClick={() => onSelect(task)}
      className={cn(
        'plan-runway-dot',
        `plan-skill-${String(task.module || 'general').toLowerCase()}`,
        session.thisWeek && 'is-this-week',
        task.is_completed && 'is-done',
        isNext && 'is-next',
        selected && 'is-selected'
      )}
      style={{ left: pct(session.offset + 0.5, span), '--i': index }}
    />
  );
}

function MobileRunwaySummary({ runway, examDate, plannedMinutes, doneMinutes }) {
  const weekPct =
    plannedMinutes > 0 ? Math.min(100, Math.round((doneMinutes / plannedMinutes) * 100)) : 0;

  return (
    <div className="flex flex-col gap-3 sm:hidden">
      {/* Compact KPI pair */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#ebeaf7] bg-[#fbfbfe] px-3 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.035]">
          <strong
            className={cn(
              NUM,
              'block text-lg font-semibold leading-none text-slate-900 dark:text-white'
            )}
          >
            {runway.sessionsLeft}
          </strong>
          <span className={cn('mt-1 block text-[11px]', SECONDARY_TEXT)}>sessions planned</span>
        </div>
        <div className="rounded-xl border border-[#ebeaf7] bg-[#fbfbfe] px-3 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.035]">
          <strong
            className={cn(
              NUM,
              'block text-lg font-semibold leading-none text-slate-900 dark:text-white'
            )}
          >
            {formatMinutes(runway.minutesLeft)}
          </strong>
          <span className={cn('mt-1 block text-[11px]', SECONDARY_TEXT)}>of study</span>
        </div>
      </div>

      {/* This week progress meter — full width, never clipped */}
      <div className="rounded-xl border border-[#ebeaf7] bg-white px-3 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            <b className={cn(NUM, 'font-semibold text-slate-900 dark:text-white')}>
              {formatMinutes(doneMinutes)}
            </b>{' '}
            of {formatMinutes(plannedMinutes)} this week
          </p>
          <span
            className={cn(
              NUM,
              'shrink-0 text-[11px] font-semibold text-[#3f47b8] dark:text-[#c3c7ff]'
            )}
          >
            {weekPct}%
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#eceafa] dark:bg-white/[0.08]">
          <div
            className="h-full origin-left rounded-full bg-[#5a63df] transition-transform duration-300 ease-out dark:bg-[#8f97ff]"
            style={{ transform: `scaleX(${weekPct === 0 ? 0 : Math.max(0.03, weekPct / 100)})` }}
          />
        </div>
      </div>

      {/* Vertical stage roadmap */}
      {(runway.stages.length > 0 || runway.hasExam) && (
        <ol className="relative flex flex-col gap-0.5 pl-5" aria-label="Study stages">
          <span
            aria-hidden="true"
            className="absolute bottom-2.5 left-[7px] top-2.5 w-px bg-[#dcdff4] dark:bg-white/[0.12]"
          />
          {runway.stages.map((stage) => (
            <li key={stage.key} className="relative flex items-center justify-between gap-2 py-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  'absolute -left-5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2',
                  stage.current
                    ? 'border-[#5a63df] bg-[#5a63df] dark:border-[#8f97ff] dark:bg-[#8f97ff]'
                    : 'border-[#c8cbe8] bg-white dark:border-white/25 dark:bg-[#141319]'
                )}
              />
              <div className="min-w-0">
                <span
                  className={cn(
                    'block truncate text-xs font-bold leading-snug',
                    stage.current
                      ? 'text-[#3f47b8] dark:text-[#c3c7ff]'
                      : 'text-slate-700 dark:text-slate-300'
                  )}
                >
                  {stage.name}
                </span>
                {stage.dateRange && (
                  <span className={cn(NUM, 'block text-[11px]', SECONDARY_TEXT)}>
                    {stage.dateRange}
                  </span>
                )}
              </div>
              {stage.current && (
                <span className="shrink-0 rounded-full bg-[#5a63df]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#3f47b8] dark:bg-[#8f97ff]/20 dark:text-[#c3c7ff]">
                  Current
                </span>
              )}
            </li>
          ))}
          {runway.hasExam && (
            <li className="relative flex items-center justify-between gap-2 py-1.5">
              <span
                aria-hidden="true"
                className="absolute -left-[19px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 rounded-[2px] bg-slate-900 dark:bg-white"
              />
              <span className="text-xs font-bold text-slate-900 dark:text-white">Exam day</span>
              <span className={cn(NUM, 'text-[11px] font-medium', SECONDARY_TEXT)}>
                {shortDate(keyDate(String(examDate).slice(0, 10)))}
              </span>
            </li>
          )}
        </ol>
      )}
    </div>
  );
}

/**
 * The page's opening: days to the exam, the stages between here and there, and
 * every planned session as a dot on one line. Stats sit on brackets over the
 * span they describe.
 */
export default function PlanRunway({
  planDays,
  phases,
  daysLeft,
  examDate,
  examDatePassed,
  plannedMinutes,
  doneMinutes,
  selectedKey,
  nextKey,
  onSelect,
  onCustomize,
  held,
}) {
  const runway = useMemo(
    () => buildRunway({ planDays, phases, daysLeft, examDatePassed }),
    [planDays, phases, daysLeft, examDatePassed]
  );
  const [focus, setFocus] = useState(null);
  const [pinned, setPinned] = useState(null);
  if (!runway) return null;

  const { span } = runway;
  const planned = new Set(
    runway.sessions.map((session) => String(session.task.module).toLowerCase())
  );
  const activeFocus = pinned || focus;
  const firstWeekEnd = Math.min(7, span);

  return (
    <section
      aria-label="Route to exam day"
      data-focus={activeFocus || undefined}
      className="plan-runway grid min-w-0 overflow-hidden rounded-xl border border-[#d8dbf6] bg-linear-to-b from-white to-[#faf9ff] lg:grid-cols-[236px_minmax(0,1fr)] dark:border-white/[0.08] dark:from-[#141319] dark:to-[#100f15]"
    >
      <Countdown
        runway={runway}
        daysLeft={daysLeft}
        examDate={examDate}
        examDatePassed={examDatePassed}
        onCustomize={onCustomize}
      />

      <div className="flex min-w-0 flex-col px-4 pb-3.5 pt-4 sm:px-6 lg:pl-7">
        {/* Phones get a crisp vertical summary; sm+ keeps the horizontal dot route. */}
        <MobileRunwaySummary
          runway={runway}
          examDate={examDate}
          plannedMinutes={plannedMinutes}
          doneMinutes={doneMinutes}
        />

        <div className="plan-runway-scroll -mx-6 hidden overflow-x-auto overscroll-x-contain px-6 sm:block">
          <div className="grid min-w-[600px] grid-cols-[minmax(0,1fr)_56px] items-start gap-x-4">
            <div className="min-w-0">
              {/* Bracket over the whole span: what is left on this route. */}
              <div className="plan-runway-span relative mb-2.5 h-[26px] text-center">
                <span className="relative inline-flex items-baseline gap-4 bg-white px-3 text-xs text-slate-500 dark:bg-[#141319] dark:text-slate-400">
                  <span>
                    <b
                      className={cn(
                        NUM,
                        'mr-1 text-base font-semibold text-slate-900 dark:text-white'
                      )}
                    >
                      {runway.sessionsLeft}
                    </b>
                    sessions planned
                  </span>
                  <span>
                    <b
                      className={cn(
                        NUM,
                        'mr-1 text-base font-semibold text-slate-900 dark:text-white'
                      )}
                    >
                      {formatMinutes(runway.minutesLeft)}
                    </b>
                    of study
                  </span>
                </span>
              </div>

              <div className="relative h-[150px]">
                {runway.stages.length > 0 && (
                  <div className="absolute inset-x-0 top-0 h-[34px]">
                    {runway.stages.map((stage, index) => (
                      <div
                        key={stage.key}
                        className={cn(
                          'plan-runway-stage absolute top-0 truncate pl-0.5 text-[11px] font-bold leading-tight sm:text-xs',
                          stage.current
                            ? 'text-[#3f47b8] dark:text-[#c3c7ff]'
                            : 'text-slate-500 dark:text-slate-400'
                        )}
                        style={{
                          left: pct(stage.start, span),
                          width: `calc(${pct(stage.end - stage.start, span)} - 4px)`,
                          '--i': index,
                        }}
                      >
                        {stage.name}
                        {stage.dateRange && (
                          <span className="block font-medium">{stage.dateRange}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* The line: planned stretch, then the part planned after this one. */}
                <div className="absolute inset-x-0 top-[46px] flex h-1.5 gap-1">
                  <span
                    className="plan-runway-line h-1.5 rounded-full bg-linear-to-r from-[#5a63df] from-[3%] to-[#cdd1fb] to-[3%] dark:to-[#3a3d78]"
                    style={{ flex: runway.planEnd }}
                  />
                  {runway.planEnd < span && (
                    <span
                      className="plan-runway-line h-1.5 rounded-full bg-[repeating-linear-gradient(90deg,#dddcea_0_6px,transparent_6px_10px)] dark:bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.12)_0_6px,transparent_6px_10px)]"
                      style={{ flex: span - runway.planEnd, animationDelay: '120ms' }}
                    />
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="plan-runway-pin absolute left-0 top-8 h-[34px] w-0.5 rounded-full bg-slate-900 dark:bg-white"
                />

                <div className="absolute inset-x-0 top-[49px] h-0">
                  {runway.sessions.map((session, index) => (
                    <RunwayDot
                      key={taskKey(session.task)}
                      session={session}
                      span={span}
                      index={index}
                      selected={taskKey(session.task) === selectedKey}
                      isNext={taskKey(session.task) === nextKey}
                      onSelect={onSelect}
                    />
                  ))}
                </div>

                <div className="absolute inset-x-0 top-[84px] h-5" aria-hidden="true">
                  {runway.ticks.map((tick) => (
                    <span
                      key={tick.offset}
                      className={cn(
                        'plan-runway-tick absolute -translate-x-1/2 whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400'
                      )}
                      style={{ left: pct(tick.offset + 0.5, span) }}
                    >
                      {shortDate(tick.date)}
                    </span>
                  ))}
                </div>

                {/* Small bracket under the first week: this week's time. */}
                <div
                  className="plan-runway-week absolute -left-1.5 top-[108px]"
                  style={{ width: `calc(${pct(firstWeekEnd, span)} + 12px)` }}
                >
                  <span
                    aria-hidden="true"
                    className="block h-2 rounded-b-md border-x-[1.5px] border-b-[1.5px] border-[#d5d8fb] dark:border-[#3a3d78]"
                  />
                  <p className="mt-1.5 whitespace-nowrap pl-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <b className={cn(NUM, 'text-sm font-semibold text-slate-900 dark:text-white')}>
                      {formatMinutes(doneMinutes)}
                    </b>{' '}
                    of {formatMinutes(plannedMinutes)} done this week
                  </p>
                </div>
              </div>
            </div>

            {runway.hasExam && (
              <div className="plan-runway-exam flex flex-col items-start gap-1.5 pt-[72px]">
                <i
                  aria-hidden="true"
                  className="block h-3.5 w-3.5 rotate-45 rounded-[3px] bg-slate-900 dark:bg-white"
                />
                <b className="text-[13px] text-slate-900 dark:text-white">Exam</b>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {shortDate(keyDate(String(examDate).slice(0, 10)))}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#eceafa] pt-3 text-xs text-slate-500 dark:border-white/[0.07] dark:text-slate-400">
          {SKILLS.map((skill) =>
            planned.has(skill) ? (
              <button
                key={skill}
                type="button"
                aria-pressed={pinned === skill}
                onMouseEnter={() => setFocus(skill)}
                onMouseLeave={() => setFocus(null)}
                onClick={() => setPinned((current) => (current === skill ? null : skill))}
                className={cn(
                  '-m-1 inline-flex items-center gap-1.5 rounded-md p-1 touch-manipulation select-none transition-colors duration-150 hover:text-slate-900 dark:hover:text-white',
                  pinned === skill &&
                    'bg-[#f4f3fb] text-slate-900 dark:bg-white/[0.07] dark:text-white'
                )}
              >
                <i aria-hidden="true" className={cn('plan-runway-key', `plan-skill-${skill}`)} />
                {getModuleStyle(skill).label}
              </button>
            ) : held?.[skill] !== undefined ? (
              // Held at the target: the plan rests it and brings it back every other week.
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300"
                title={`${getModuleStyle(skill).label} is holding at band ${held[skill].toFixed(1)}, your target, so the plan gives the time to weaker skills. It comes back every other week to keep it there.`}
              >
                <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
                {getModuleStyle(skill).label} · on target
              </span>
            ) : (
              // A skill with no sessions stays in the key, so its absence reads as a
              // choice the plan made rather than a missing feature.
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 text-slate-400 dark:text-slate-500"
                title="This plan has no sessions for this skill right now. It schedules your weakest measured question types first."
              >
                <i
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full border-2 border-dashed border-current"
                />
                {getModuleStyle(skill).label} · none planned
              </span>
            )
          )}
          <span className={cn('basis-full sm:ml-auto sm:basis-auto', SECONDARY_TEXT)}>
            <span className="sm:hidden">
              {runway.hasExam && !runway.plannedUntilExam && runway.plannedThrough
                ? `Planned to ${shortDate(runway.plannedThrough)} · later weeks follow your results.`
                : 'Later sessions follow your results.'}
            </span>
            <span className="max-sm:hidden">
              {runway.hasExam && !runway.plannedUntilExam && runway.plannedThrough
                ? `Filled dots are this week. Sessions are planned to ${shortDate(runway.plannedThrough)}; later weeks follow your results.`
                : 'Filled dots are this week. Later sessions are a draft that follows your results.'}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
