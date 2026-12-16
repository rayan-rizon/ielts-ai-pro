import React from 'react';
import { ArrowRight, Flag } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM, WELL } from '@/features/dashboard/components/primitives';
import { Filters, ResultCard } from './cardParts';
import {
  BODY,
  FOCUS,
  OUTCOME,
  OUTCOME_ORDER,
  QUIET_BUTTON,
  RULE,
  STRONG,
  delay,
} from './cardStyles';
import { worstSection } from './resultOverview';

function TypeRow({ entry, questions, index, testType, pinned, active, onPin, onHover }) {
  const worst = worstSection(entry.bySection, testType);
  const pips = OUTCOME_ORDER.flatMap((status) => questions.filter((q) => q.status === status));
  return (
    <button
      type="button"
      aria-pressed={pinned}
      onClick={onPin}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover(entry.type)}
      onPointerLeave={() => onHover(null)}
      className={cn(
        FOCUS,
        '-mx-2.5 flex min-h-11 flex-1 flex-col justify-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-left transition-colors duration-150',
        active && 'bg-[rgb(var(--rc-accent)/0.1)]'
      )}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className={cn(STRONG, 'min-w-0 truncate text-[13px] font-bold leading-[17px]')}>
          {entry.label}
          {worst && (
            <span className={cn(BODY, 'ml-1.5 font-medium')}>
              <span className="hidden sm:inline">most </span>lost in {worst}
            </span>
          )}
        </span>
        <span className={cn(NUM, STRONG, 'text-[13px] font-extrabold')}>
          {entry.correct}
          <span className="font-medium text-slate-500 dark:text-slate-400">/{entry.total}</span>
        </span>
      </span>
      <TypePips pips={pips} entry={entry} start={350 + index * 50} />
    </button>
  );
}

/** One pip per question; a plain bar when the result has no question details. */
function TypePips({ pips, entry, start }) {
  if (pips.length !== entry.total) {
    return (
      <span className="block h-2.5 overflow-hidden rounded bg-[rgb(var(--rc-track))]">
        <span
          className={cn('rc-grow-x block h-full rounded', OUTCOME.correct.fill)}
          style={{ width: `${entry.accuracy}%`, ...delay(start) }}
        />
      </span>
    );
  }
  return (
    <span className="flex gap-[3px]" aria-hidden="true">
      {pips.map((q, index) => (
        <span
          key={q.qNum}
          className={cn('rc-pop h-2.5 max-w-[22px] flex-1 rounded-[3px]', OUTCOME[q.status].fill)}
          style={delay(start + index * 12)}
        />
      ))}
    </span>
  );
}

export function MarkLossCard({ loss, questions, testType, pinned, active, onPin, onHover, order }) {
  return (
    <ResultCard
      title="Where your marks went"
      order={order}
      className="gap-1 pb-2.5"
      aside={
        <span className={cn('text-[13px] font-extrabold', OUTCOME.wrong.ink)}>
          {loss.totalLost > 0 && (
            <>
              <span className={NUM}>{loss.totalLost}</span> lost
            </>
          )}
        </span>
      }
    >
      {loss.types.length ? (
        <div className="flex flex-1 flex-col justify-evenly">
          {loss.types.map((entry, index) => (
            <TypeRow
              key={entry.type}
              entry={entry}
              index={index}
              testType={testType}
              questions={questions.filter((q) => q.type === entry.type)}
              pinned={pinned === entry.type}
              active={active === entry.type}
              onPin={() => onPin(pinned === entry.type ? null : entry.type)}
              onHover={onHover}
            />
          ))}
        </div>
      ) : (
        <p className={cn(BODY, 'py-6')}>
          No question-type breakdown was recorded for this attempt.
        </p>
      )}
    </ResultCard>
  );
}

const changesText = (question, testType) => {
  if (question.changes === null) return testType === 'listening' ? 'Not tracked' : 'Not recorded';
  if (question.changes === 0) return 'No';
  return question.changes === 1 ? 'Once' : `${question.changes} times`;
};
const flagText = ({ flagged }) => {
  if (flagged === null) return 'Not recorded';
  return flagged ? 'Yes' : 'No';
};

/** One fact about the question. Only something that happened is written in bold. */
function DetailRow({ label, value, notable = true, icon: Icon }) {
  return (
    <div className={cn(RULE, 'flex min-h-9 flex-1 items-center justify-between gap-3 border-t')}>
      <dt className={BODY}>{label}</dt>
      <dd
        className={cn(
          'flex items-center gap-1.5 text-right text-xs leading-4',
          notable ? [STRONG, 'font-bold'] : 'font-medium text-slate-500 dark:text-slate-400'
        )}
      >
        {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
        {value}
      </dd>
    </div>
  );
}

function QuestionDetail({ question, testType, onOpen }) {
  const { qNum, status, typeLabel, sectionLabel, changes, flagged } = question;
  return (
    <div className={cn(WELL, 'flex flex-col rounded-xl p-3')}>
      <div className="flex items-center gap-2.5 pb-3" aria-live="polite">
        <span
          className={cn(
            NUM,
            OUTCOME[status].cell,
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border text-base font-extrabold'
          )}
        >
          <span className="sr-only">Question </span>
          {qNum}
        </span>
        <div className="min-w-0">
          <p className={cn(OUTCOME[status].ink, 'text-[15px] font-extrabold leading-5')}>
            {OUTCOME[status].label}
          </p>
          <p className={BODY}>{typeLabel || `Question ${qNum}`}</p>
        </div>
      </div>
      <dl className="flex flex-1 flex-col">
        {sectionLabel && <DetailRow label="From" value={sectionLabel} />}
        <DetailRow label="Changed" value={changesText(question, testType)} notable={changes > 0} />
        <DetailRow
          label="Flagged"
          value={flagText(question)}
          notable={flagged === true}
          icon={flagged ? Flag : null}
        />
      </dl>
      <button
        type="button"
        onClick={() => onOpen(qNum)}
        aria-label={`Open question ${qNum}`}
        className={cn(QUIET_BUTTON, 'mt-1 w-full')}
      >
        Open question
        <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

function QuestionCell({ question, selected, dim, onSelect }) {
  const { qNum, status, typeLabel } = question;
  const name = [`Question ${qNum}`, typeLabel, OUTCOME[status].label.toLowerCase()];
  return (
    <button
      type="button"
      aria-label={name.filter(Boolean).join(', ')}
      aria-pressed={selected}
      data-dim={dim || undefined}
      onClick={() => onSelect(qNum)}
      style={delay(350 + qNum * 8)}
      className={cn(
        NUM,
        OUTCOME[status].cell,
        FOCUS,
        'rc-pop flex h-10 items-center justify-center rounded-lg border text-xs font-bold transition-[opacity,transform] duration-150 ease-out active:scale-[0.96] motion-reduce:transform-none sm:h-9 lg:h-auto lg:min-h-8 lg:max-h-[52px]',
        dim && 'opacity-25',
        selected && 'ring-2 ring-[rgb(var(--rc-accent))] ring-offset-2 dark:ring-offset-[#131218]'
      )}
    >
      {qNum}
    </button>
  );
}

/** Columns that keep a passage on one row when there is room, and tappable when not. */
const gridColumns = (groups) => {
  const longest = Math.max(1, ...groups.map((group) => group.questions.length));
  const wide = longest <= 16 ? longest : 14;
  return { '--rc-cols': wide, '--rc-cols-sm': longest <= 10 ? 5 : 7 };
};

export function AnswerMapCard({
  groups,
  stats,
  testType,
  selected,
  onSelect,
  filter,
  onFilter,
  activeType,
  onOpen,
  order,
  className,
}) {
  const isDim = (q) =>
    (filter !== 'all' && q.status !== filter) || (activeType !== null && q.type !== activeType);
  return (
    <ResultCard
      title="Answer map"
      order={order}
      className={cn('gap-2.5', className)}
      aside={
        <Filters
          className="-ml-2 sm:-my-1.5 sm:-mr-1.5 sm:ml-0"
          value={filter}
          onChange={onFilter}
          options={[
            { id: 'all', label: 'All', count: stats.total },
            { id: 'wrong', label: 'Incorrect', count: stats.wrong },
            { id: 'skipped', label: 'Skipped', count: stats.skipped },
          ]}
        />
      }
    >
      <div className="grid flex-1 gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="flex flex-col gap-2.5" style={gridColumns(groups)}>
          {groups.map((group) => (
            <div key={group.key} className="flex flex-1 flex-col gap-1">
              <div className="flex justify-between">
                <span className={cn(STRONG, 'text-xs font-bold leading-4')}>{group.label}</span>
                <span className={BODY}>
                  <b className={cn(NUM, STRONG)}>
                    {group.correct}/{group.total}
                  </b>{' '}
                  correct
                </span>
              </div>
              <div className="grid flex-1 grid-cols-[repeat(var(--rc-cols-sm),minmax(0,1fr))] gap-1.5 sm:grid-cols-[repeat(var(--rc-cols),minmax(0,1fr))]">
                {group.questions.map((question) => (
                  <QuestionCell
                    key={question.qNum}
                    question={question}
                    selected={question.qNum === selected?.qNum}
                    dim={isDim(question)}
                    onSelect={onSelect}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        {selected && <QuestionDetail question={selected} testType={testType} onOpen={onOpen} />}
      </div>
    </ResultCard>
  );
}
