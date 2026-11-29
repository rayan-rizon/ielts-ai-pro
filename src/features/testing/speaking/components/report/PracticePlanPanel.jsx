import { speakingReportT } from '../../utils/speakingReportStrings';
import React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { MUTED, NUM, Panel } from '@/features/dashboard/components/primitives';
import { localDayKey } from '../../utils/speakingReportPractice';
import { AddToPlan } from '@/features/testing/writing/report/components/AddToPlan';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { describeSound } from '../../utils/speakingDrillLibrary';
import {
  FOCUS_RING,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
  SECTION_HEADING,
  TEXT_BUTTON,
} from './reportStyles';

function drillLink(drill) {
  if (drill.route === '/grammar') return { to: '/grammar', label: 'Open Grammar Lab' };
  if (drill.route === '/vocabulary') return { to: '/vocabulary', label: 'Open Vocabulary' };
  return null;
}

/** The answer a drill is best practised on: its own part, else the shortest answer. */
function drillAnswer(drill, answers) {
  const part = { part2_full_turn: 2, part3_opinion_turn: 3 }[drill.id];
  const inPart = part ? answers.find((answer) => answer.part === part) : null;
  return inPart || [...answers].sort((first, second) => first.words - second.words)[0] || null;
}

function DayTicks({ drill, week, done, onToggle }) {
  const today = localDayKey();
  return (
    <div className="mt-2.5 flex gap-1" role="group" aria-label={`Days you did ${drill.title}`}>
      {week.map((day) => {
        const checked = done.includes(day.key);
        const future = day.key > today;
        return (
          <button
            key={day.key}
            type="button"
            aria-pressed={checked}
            aria-label={`${day.label}${checked ? ', done' : ''}`}
            title={day.label}
            disabled={future}
            onClick={() => onToggle(drill.id, day.key)}
            className={cn(
              'grid h-7 flex-1 place-items-center rounded-md border text-[10.5px] font-bold transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95] disabled:active:scale-100',
              FOCUS_RING,
              'focus-visible:ring-offset-1',
              checked
                ? 'border-[#5a63df] bg-[#5a63df] text-white dark:border-[#8f97ff] dark:bg-[#8f97ff] dark:text-[#100f15]'
                : 'border-[#e4e2f0] bg-white text-slate-500 hover:border-[#5a63df]/50 dark:border-white/10 dark:bg-white/4 dark:text-slate-400',
              day.key === today &&
                !checked &&
                'border-[#5a63df]/60 text-[#5a63df] dark:text-[#afb5ff]',
              future && 'cursor-not-allowed opacity-40 hover:border-[#e4e2f0]'
            )}
          >
            {checked ? <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /> : day.short}
          </button>
        );
      })}
    </div>
  );
}

export default function PracticePlanPanel({
  drills,
  week,
  days,
  onToggleDay,
  sourceId: _sourceId,
  sessionId,
  language,
  answers = [],
  onRehearse,
}) {
  const t = speakingReportT(language);
  const totalDone = drills.reduce((sum, drill) => sum + (days[drill.id]?.length || 0), 0);

  return (
    <Panel className="overflow-hidden p-4" aria-labelledby="speaking-plan-title">
      <h2 id="speaking-plan-title" className={SECTION_HEADING}>
        {t('practice')}
      </h2>
      <p className={cn('mt-0.5 text-[12.5px] leading-relaxed', MUTED)}>
        Short exercises picked from your answers.
      </p>

      <ol className="mt-3 space-y-2">
        {drills.map((drill, index) => {
          const link = drillLink(drill);
          const target = link || !onRehearse ? null : drillAnswer(drill, answers);
          const done = days[drill.id] || [];
          return (
            <li
              key={drill.id}
              className="rounded-lg border border-[#ebeaf7] px-3 py-2.5 dark:border-white/10"
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    NUM,
                    'grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold',
                    index === 0
                      ? 'bg-[#5a63df] text-white dark:bg-[#8f97ff] dark:text-[#100f15]'
                      : 'bg-[#f4f3fb] text-slate-600 dark:bg-white/8 dark:text-slate-300'
                  )}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <h3 className="min-w-0 break-words text-[13.5px] font-bold text-slate-900 dark:text-white">
                      {drill.title}
                      {index === 0 && (
                        <span className="ml-2 inline-block rounded-full bg-[#5a63df]/10 px-2 py-0.5 align-middle text-[10.5px] font-bold text-[#5a63df] dark:bg-[#8f97ff]/15 dark:text-[#afb5ff]">
                          Start here
                        </span>
                      )}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn(NUM, 'text-[11px]', MUTED)}>{drill.minutes} min</span>
                      {target && (
                        <button
                          type="button"
                          className={cn(PRIMARY_BUTTON, 'min-h-8 px-3 text-[12px]')}
                          onClick={() => onRehearse(target.id)}
                        >
                          Answer it again
                        </button>
                      )}
                      {link && (
                        <Link to={link.to} className={cn(QUIET_BUTTON, 'min-h-8 px-3 text-[12px]')}>
                          {link.label}
                        </Link>
                      )}
                    </div>
                  </div>
                  {drill.reason && (
                    <p className={cn('mt-0.5 text-[12px] leading-snug', MUTED)}>{drill.reason}</p>
                  )}
                </div>
              </div>

              <div className="mt-1.5 flex flex-wrap items-start gap-x-4 gap-y-1.5 pl-[30px]">
                <details className="group open:basis-full">
                  <summary
                    className={cn(
                      TEXT_BUTTON,
                      'cursor-pointer list-none [&::-webkit-details-marker]:hidden'
                    )}
                  >
                    How to do it
                    <ChevronDown
                      className="h-3 w-3 transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12.5px] leading-relaxed text-slate-600 marker:text-slate-400 dark:text-slate-300">
                    {drill.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  {drill.pairs?.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {drill.pairs.map((pair) => (
                        <li
                          key={pair.sound}
                          className="text-[12.5px] text-slate-700 dark:text-slate-200"
                        >
                          <span className="font-bold">{describeSound(pair.sound)}</span>{' '}
                          <span className={MUTED}>{pair.pairs}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>

                <details className="open:basis-full">
                  <summary
                    className={cn(
                      TEXT_BUTTON,
                      'cursor-pointer list-none [&::-webkit-details-marker]:hidden'
                    )}
                  >
                    Track practice
                  </summary>
                  <DayTicks drill={drill} week={week} done={done} onToggle={onToggleDay} />
                </details>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-3">
        <AddToPlan
          t={reportT(language)}
          drills={drills}
          sessionId={sessionId}
          taskType="Speaking"
        />
      </div>
      <p className={cn('mt-3 text-[12px]', MUTED)}>
        <span className={cn(NUM, 'font-bold text-slate-700 dark:text-slate-200')}>{totalDone}</span>{' '}
        practice {totalDone === 1 ? 'session' : 'sessions'} done this week
      </p>
    </Panel>
  );
}
