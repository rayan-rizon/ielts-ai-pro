import React from 'react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { ResultCard } from './cardParts';
import { BODY, OUTCOME, STRONG, delay } from './cardStyles';

const READING = {
  improving: { text: 'Improving', ink: OUTCOME.correct.ink, dot: '--rc-ok' },
  declining: { text: 'Declining', ink: OUTCOME.wrong.ink, dot: '--rc-bad' },
  recurring: { text: 'Still weak', ink: OUTCOME.skipped.ink, dot: '--rc-skip' },
  stable: { text: 'Stable', ink: 'text-slate-500 dark:text-slate-400', dot: '--rc-accent' },
  limited: { text: 'New', ink: 'text-slate-500 dark:text-slate-400', dot: '--rc-accent' },
};

function Shift({ before, now, color, start }) {
  return (
    <div className="relative mx-1.5 h-3" aria-hidden="true">
      <span className="absolute -inset-x-1.5 top-[5px] h-0.5 rounded bg-[rgb(var(--rc-track))]" />
      {before !== null && (
        <>
          <span
            className="rc-grow-x absolute top-1 h-1 rounded-sm opacity-50"
            style={{
              left: `${Math.min(before, now)}%`,
              width: `${Math.abs(now - before)}%`,
              background: color,
              transformOrigin: now >= before ? 'left' : 'right',
              ...delay(start),
            }}
          />
          <span
            className="absolute top-0.5 -ml-1 h-2 w-2 rounded-full border-2 border-slate-400 bg-white dark:border-slate-500 dark:bg-[#131218]"
            style={{ left: `${before}%` }}
          />
        </>
      )}
      <span
        className="rc-pop absolute top-0 -ml-1.5 h-3 w-3 rounded-full"
        style={{ left: `${now}%`, background: color, ...delay(start + 250) }}
      />
    </div>
  );
}

function SkillRow({ entry, index }) {
  const reading = READING[entry.trend.status] || READING.stable;
  const before = entry.trend.historicalAccuracy;
  return (
    <li className="space-y-1">
      <p className="flex items-baseline justify-between gap-3">
        <span className={cn(STRONG, 'min-w-0 truncate text-[13px] font-bold')}>{entry.label}</span>
        <span className={cn('shrink-0 text-xs font-bold', reading.ink)}>
          {reading.text}{' '}
          <span className={cn(NUM, STRONG)}>
            {before !== null && (
              <>
                {before}
                <span aria-hidden="true">→</span>
                <span className="sr-only"> to </span>
              </>
            )}
            {entry.accuracy}%
          </span>
        </span>
      </p>
      <Shift
        before={before}
        now={entry.accuracy}
        color={`rgb(var(${reading.dot}))`}
        start={450 + index * 70}
      />
    </li>
  );
}

const Legend = () => (
  <span className={cn(BODY, 'flex items-center gap-2.5')}>
    <span className="flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full border-2 border-slate-400" aria-hidden="true" />
      Before
    </span>
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full bg-[rgb(var(--rc-accent))]" aria-hidden="true" />
      This test
    </span>
  </span>
);

export function SkillShiftCard({ analysis, loading, order }) {
  const compared = analysis.typeLosses.some((entry) => entry.trend.historicalAccuracy !== null);
  return (
    <ResultCard
      title="Skills, then and now"
      order={order}
      className="gap-3"
      aside={compared && <Legend />}
    >
      <ul className="flex flex-1 flex-col justify-between gap-3">
        {analysis.typeLosses.map((entry, index) => (
          <SkillRow key={entry.type} entry={entry} index={index} />
        ))}
      </ul>
      {!compared && !loading && (
        <p className={BODY}>
          Not enough history yet. Two more tests with these question types will show a trend.
        </p>
      )}
    </ResultCard>
  );
}
