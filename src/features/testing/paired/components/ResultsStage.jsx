import React, { useEffect, useMemo } from 'react';
import { animate, m, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { MICRO, PANEL, Pill } from '@/features/dashboard/components/primitives.jsx';
import {
  ReiconAlertCircle,
  ReiconArrowRight,
  ReiconLock,
  ReiconRefresh,
} from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import { testRoomPath } from '../pairedApi';
import { firstName } from '../utils/avatar';
import MemberAvatar from './MemberAvatar';
import AnswerGrid from './AnswerGrid';
import { EASE_OUT, PAL, YOU, formatQuestionType, rise } from './pairedTheme';
import { sharedWeakTypes } from '../utils/flow';

function typeRows(mineSummary, partnerSummary) {
  const types = new Set([
    ...Object.keys(mineSummary?.typeStats || {}),
    ...Object.keys(partnerSummary?.typeStats || {}),
  ]);
  return [...types].map((type) => ({
    key: type,
    label: formatQuestionType(type),
    mine: mineSummary?.typeStats?.[type],
    partner: partnerSummary?.typeStats?.[type],
  }));
}

function Band({ value, className }) {
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(reduce ? value : 0);
  const text = useTransform(motionValue, (v) => v.toFixed(1));

  useEffect(() => {
    if (reduce) {
      motionValue.set(value);
      return undefined;
    }
    const controls = animate(motionValue, value, { duration: 0.7, ease: EASE_OUT, delay: 0.1 });
    return () => controls.stop();
  }, [value, reduce, motionValue]);

  return <m.span className={className}>{text}</m.span>;
}

function Meter({ value, tone, delay = 0 }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-[#efeef6] dark:bg-white/[0.07]">
      <m.span
        className={cn('block h-full origin-left rounded-full', tone.fill)}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: Math.max(0, Math.min(1, value)) }}
        transition={{ duration: 0.5, ease: EASE_OUT, delay }}
      />
    </span>
  );
}

function ScoreSide({ member, isMine, label, align = 'left' }) {
  const summary = member?.summary;
  const total = summary?.totalQuestions || 40;
  const tone = isMine ? YOU : PAL;
  return (
    <div
      className={cn(
        'flex items-center gap-4 p-5 md:p-7',
        align === 'right' && 'md:flex-row-reverse md:text-right'
      )}
    >
      <MemberAvatar member={member} isMine={isMine} size="xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{label}</p>
        {summary ? (
          <Band
            value={summary.bandScore}
            className={cn(
              'block font-mono text-5xl font-extrabold leading-none tracking-tighter tabular-nums md:text-6xl',
              tone.text
            )}
          />
        ) : (
          <span className="block font-mono text-5xl font-extrabold text-slate-300">—</span>
        )}
        <p className={cn(MICRO, 'mt-1.5 text-slate-500 dark:text-slate-400')}>estimated band</p>
        <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
          {summary?.correctAnswers ?? '—'}/{total} correct · {summary?.percentage ?? 0}%
        </p>
        <span className={cn('mt-2 block max-w-[160px]', align === 'right' && 'md:ml-auto')}>
          <Meter value={(summary?.correctAnswers || 0) / total} tone={tone} delay={0.15} />
        </span>
      </div>
    </div>
  );
}

const ratio = (stat) => (stat?.total ? stat.correct / stat.total : 0);
const fraction = (stat) => (stat ? `${stat.correct}/${stat.total}` : '—');

function PairRow({ row, index, flag }) {
  return (
    <li
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_44px_44px] items-center gap-2 sm:gap-3 border-t border-[#efeef6] py-2.5 text-[13.5px] font-semibold text-slate-700 sm:grid-cols-[180px_minmax(0,1fr)_52px_52px] dark:border-white/[0.05] dark:text-slate-200',
        flag && '-mx-2.5 rounded-lg border-transparent bg-[rgb(var(--signal-fault)/0.05)] px-2.5'
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {flag && (
          <ReiconAlertCircle
            className="h-3.5 w-3.5 shrink-0 text-[rgb(var(--signal-fault))]"
            aria-label="Both under 60%"
          />
        )}
        <span className="truncate">{row.label}</span>
      </span>
      <span className="hidden gap-1 sm:grid">
        <Meter value={ratio(row.mine)} tone={YOU} delay={0.05 * index} />
        <Meter value={ratio(row.partner)} tone={PAL} delay={0.05 * index + 0.03} />
      </span>
      <span className="text-right font-mono tabular-nums">{fraction(row.mine)}</span>
      <span className="text-right font-mono tabular-nums">{fraction(row.partner)}</span>
    </li>
  );
}

function PairBars({ rows, partnerName, title, flagged = new Set() }) {
  if (!rows.length) return null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">{title}</h3>
        <span className="flex gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-[3px]', YOU.fill)} />
            You
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-[3px]', PAL.fill)} />
            {partnerName}
          </span>
        </span>
      </div>
      <ul>
        {rows.map((row, index) => (
          <PairRow key={row.key} row={row} index={index} flag={flagged.has(row.key)} />
        ))}
      </ul>
    </div>
  );
}

export default function ResultsStage({ room, mine, partner }) {
  const partnerName = firstName(partner, 'Your friend');
  const mineSummary = mine?.summary;
  const partnerSummary = partner?.summary;
  const bandDelta = Number(
    ((mineSummary?.bandScore ?? 0) - (partnerSummary?.bandScore ?? 0)).toFixed(1)
  );
  const correctDelta = (mineSummary?.correctAnswers ?? 0) - (partnerSummary?.correctAnswers ?? 0);
  const weak = useMemo(
    () => sharedWeakTypes(mineSummary, partnerSummary),
    [mineSummary, partnerSummary]
  );
  const flagged = useMemo(() => new Set(weak.map((item) => item.type)), [weak]);
  const types = useMemo(() => typeRows(mineSummary, partnerSummary), [mineSummary, partnerSummary]);
  const leader = bandDelta > 0 ? 'You lead' : bandDelta < 0 ? `${partnerName} leads` : 'Tied';
  const gapText =
    correctDelta === 0
      ? 'Same number correct'
      : `${Math.abs(correctDelta)} ${Math.abs(correctDelta) === 1 ? 'question' : 'questions'} apart`;

  return (
    <div className="grid gap-4">
      <m.section {...rise(0)} className={cn(PANEL, 'overflow-hidden')}>
        <div className="grid md:grid-cols-[1fr_auto_1fr]">
          <ScoreSide member={mine} isMine label="Your result" />
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-y border-[#efeef6] bg-[#fcfcff] px-6 py-3 md:flex-col md:border-x md:border-y-0 dark:border-white/[0.05] dark:bg-white/[0.015]">
            <span className={cn(MICRO, 'text-slate-500 dark:text-slate-400')}>Difference</span>
            <span className="font-mono text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {bandDelta > 0
                ? `+${bandDelta.toFixed(1)}`
                : bandDelta === 0
                  ? '0.0'
                  : bandDelta.toFixed(1)}
            </span>
            <Pill
              tone={bandDelta > 0 ? 'ok' : bandDelta === 0 ? 'accent' : 'warn'}
              className="px-2.5 py-1 text-[11px]"
            >
              {leader}
            </Pill>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {gapText}
            </span>
          </div>
          <ScoreSide member={partner} label={partnerName} align="right" />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[#e4e2f0] px-5 py-3 text-xs font-semibold text-slate-500 dark:border-white/[0.07] dark:text-slate-400">
          <Pill tone="ok" className="px-2.5 py-1 text-[11px]">
            Both finished
          </Pill>
          <span className="inline-flex items-center gap-1.5">
            <ReiconLock className="h-3.5 w-3.5" aria-hidden="true" /> Answers stay private
          </span>
        </div>
      </m.section>

      <AnswerGrid mine={mine} partner={partner} partnerName={partnerName} />

      {weak.length > 0 && (
        <m.section
          {...rise(2)}
          className="flex flex-wrap items-center gap-4 rounded-[14px] border border-[#e7e9fc] bg-[#f3f4fe] p-4 sm:p-5 dark:border-[#8f97ff]/20 dark:bg-[#8f97ff]/[0.07]"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="amber" className="px-2.5 py-1 text-[11px]">
                {weak.length} shared focus {weak.length === 1 ? 'area' : 'areas'}
              </Pill>
            </div>
            <p className="mt-2 text-[15px] font-semibold text-slate-700 dark:text-slate-200">
              Practise these together next.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {weak.map((item) => (
                <li
                  key={item.type}
                  className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg border border-[#e4e2f0] bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                >
                  {formatQuestionType(item.type)}
                  <span className="text-[rgb(var(--signal-warn))]">Both below target</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {item.mine}% / {item.partner}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </m.section>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1.55fr_1fr]">
        <m.section {...rise(3)} className={cn(PANEL, 'p-4 sm:p-6')}>
          <PairBars
            rows={types}
            partnerName={partnerName}
            title="By question type"
            flagged={flagged}
          />
        </m.section>

        <m.section {...rise(4)} className={cn(PANEL, 'p-5')}>
          <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">What next</h3>
          <div className="mt-3 grid gap-2">
            <Button
              asChild
              className="h-12 justify-between rounded-xl bg-[#5a63df] px-4 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4a52c9] active:scale-[0.98]"
            >
              <Link to={`${testRoomPath(room)}&review=true&view-results=true`}>
                My private review <ReiconArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-12 justify-start gap-2 rounded-xl border-[#e4e2f0] px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.98] dark:border-white/10"
            >
              <Link to={`/${room.test_type}`}>
                <ReiconRefresh className="h-4 w-4" aria-hidden="true" /> Take another together
              </Link>
            </Button>
          </div>
        </m.section>
      </div>
    </div>
  );
}
