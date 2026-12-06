import React from 'react';
import { m } from 'framer-motion';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import { PAL, YOU, rise } from './pairedTheme';

/** Split question marks into the test's sections using the section totals. */
function sectionsOf(summary, marksA, marksB) {
  const sections = summary?.sectionStats?.length
    ? summary.sectionStats
    : [{ title: 'Questions', total: marksA.length }];
  let start = 0;
  return sections.map((section, index) => {
    const end = start + (section.total || 0);
    const block = {
      key: `${section.title}-${index}`,
      title: section.title || `Part ${index + 1}`,
      start,
      mine: marksA.slice(start, end),
      partner: marksB.slice(start, end),
    };
    start = end;
    return block;
  });
}

function comparable(a, b) {
  if (!Array.isArray(a)) return false;
  if (!Array.isArray(b)) return false;
  return a.length === b.length;
}

const sum = (marks) => marks.reduce((total, mark) => total + mark, 0);

function Cell({ ok, tone, index }) {
  return (
    <span
      style={{ '--i': index }}
      className={cn(
        'paired-cell relative block aspect-square w-full rounded-[4px]',
        ok ? tone.fill : 'bg-[rgb(var(--signal-fault)/0.12)]'
      )}
    >
      {!ok && (
        <span className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-[rgb(var(--signal-fault))]" />
      )}
    </span>
  );
}

function Section({ block, partnerName }) {
  return (
    <div className="min-w-0" style={{ flexGrow: block.mine.length, flexBasis: 0 }}>
      <p className="mb-2 flex items-baseline justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
        <span className="truncate text-slate-700 dark:text-slate-200">{block.title}</span>
        <span className="font-mono tabular-nums">
          {sum(block.mine)} · {sum(block.partner)}
        </span>
      </p>
      <ol
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${block.mine.length}, minmax(0, 1fr))` }}
      >
        {block.mine.map((ok, offset) => {
          const number = block.start + offset + 1;
          const partnerOk = Boolean(block.partner[offset]);
          const bothMissed = !ok && !partnerOk;
          return (
            <li
              key={number}
              aria-label={`Question ${number}: you ${ok ? 'right' : 'wrong'}, ${partnerName} ${partnerOk ? 'right' : 'wrong'}`}
              className="grid gap-[3px]"
            >
              <Cell ok={Boolean(ok)} tone={YOU} index={number} />
              <Cell ok={partnerOk} tone={PAL} index={number} />
              <span
                aria-hidden="true"
                className={cn(
                  'text-center font-mono text-[11px] leading-4 tabular-nums',
                  bothMissed
                    ? 'font-bold text-[rgb(var(--signal-fault))]'
                    : 'text-slate-400 dark:text-slate-500'
                )}
              >
                {number}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Every question for both students, side by side. Needs per-question marks in both summaries. */
export default function AnswerGrid({ mine, partner, partnerName }) {
  const marksA = mine?.summary?.questionMarks;
  const marksB = partner?.summary?.questionMarks;
  if (!comparable(marksA, marksB)) return null;
  const blocks = sectionsOf(mine.summary, marksA, marksB);
  const missedByBoth = marksA.filter((ok, index) => !ok && !marksB[index]).length;

  return (
    <m.section {...rise(1)} className={cn(PANEL, 'p-4 sm:p-6')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">
            Every question
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-[rgb(var(--signal-fault))]">Red numbers</span>:
            missed by both ({missedByBoth})
          </p>
        </div>
        <span className="flex flex-wrap gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-[3px]', YOU.fill)} />
            You (top)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-[3px]', PAL.fill)} />
            {partnerName}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[rgb(var(--signal-fault)/0.25)]" />
            Wrong or blank
          </span>
        </span>
      </div>
      <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
        {blocks.map((block) => (
          <Section key={block.key} block={block} partnerName={partnerName} />
        ))}
      </div>
    </m.section>
  );
}
