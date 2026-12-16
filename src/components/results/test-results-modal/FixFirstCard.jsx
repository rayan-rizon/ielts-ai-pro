import React from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { Filters, ResultCard } from './cardParts';
import { ACCENT_INK, BODY, FOCUS, OUTCOME, STRONG } from './cardStyles';
import { labelQuestionType } from './premiumAnalysis';

const SHOWN = 5;

const BUCKETS = [
  { id: 'nearMiss', label: 'Spelling', reason: 'Check the spelling', status: 'wrong' },
  { id: 'changedWrong', label: 'Changed', reason: 'Changed, ended wrong', status: 'wrong' },
  { id: 'skipped', label: 'Left blank', reason: 'Left blank', status: 'skipped' },
  { id: 'otherWrong', label: 'Incorrect', reason: 'Wrong answer', status: 'wrong' },
];

const SLIP_REASONS = {
  letters: 'Check the spelling',
  plural: 'Singular or plural',
  spacing: 'Check the spacing',
};

/** What was written, then what was right: the slip is the two words side by side. */
const Slip = ({ written, correct }) => (
  <span className="flex min-w-0 items-center gap-1.5">
    <span className={cn(OUTCOME.wrong.ink, 'truncate')}>{written}</span>
    <ArrowRight className={cn(BODY, 'h-3 w-3 shrink-0')} strokeWidth={2.5} aria-hidden="true" />
    <span className={cn(OUTCOME.correct.ink, 'truncate')}>{correct}</span>
  </span>
);

function describeMistake(item) {
  const { reason, status } = BUCKETS.find((bucket) => bucket.id === item.bucket);
  const type = item.type ? labelQuestionType(item.type) : null;
  if (!item.slip) return { status, title: reason, side: type, spoken: [reason, type] };
  const written = String(item.userAnswer).trim();
  const side = SLIP_REASONS[item.slip.kind];
  return {
    status,
    title: <Slip written={written} correct={item.slip.correct} />,
    side,
    spoken: [`You wrote ${written}`, `correct answer ${item.slip.correct}`, side],
  };
}

function MistakeRow({ item, onReview }) {
  const { status, title, side, spoken } = describeMistake(item);
  return (
    <button
      type="button"
      onClick={() => onReview(item)}
      aria-label={[`Review question ${item.questionNumber}`, ...spoken].filter(Boolean).join(', ')}
      className={cn(
        FOCUS,
        'group -mx-2 flex h-12 items-center gap-2.5 rounded-[9px] px-2 text-left transition-colors duration-150 hover:bg-[#f4f3fb] active:bg-[#ebe9f7] sm:h-[38px] dark:hover:bg-white/5 dark:active:bg-white/10'
      )}
    >
      <span
        className={cn(
          NUM,
          OUTCOME[status].cell,
          'flex h-[30px] w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-bold'
        )}
      >
        {item.questionNumber}
      </span>
      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-2.5">
        <span
          className={cn(
            STRONG,
            'text-[13px] font-bold leading-[18px]',
            item.slip ? 'min-w-0' : 'shrink-0'
          )}
        >
          {title}
        </span>
        <span
          className={cn(
            BODY,
            'sm:flex-1 sm:text-right',
            item.slip ? 'shrink-0' : 'min-w-0 truncate'
          )}
        >
          {side}
        </span>
      </span>
      <ChevronRight
        className={cn(ACCENT_INK, 'h-3.5 w-3.5 shrink-0')}
        strokeWidth={2.5}
        aria-hidden="true"
      />
    </button>
  );
}

export function FixFirstCard({ analysis, onReview, order }) {
  const [bucket, setBucket] = React.useState('all');
  const [expanded, setExpanded] = React.useState(false);
  const all = analysis.mistakes;
  const list = bucket === 'all' ? all : all.filter((item) => item.bucket === bucket);
  const shown = expanded ? list : list.slice(0, SHOWN);

  if (!all.length) {
    return (
      <ResultCard title="Fix these first" order={order}>
        <p className={cn(STRONG, 'flex flex-1 items-center justify-center py-8 text-sm font-bold')}>
          {analysis.typeLosses.some((entry) => entry.lost > 0)
            ? 'This result did not store which questions were missed.'
            : 'Nothing to fix. Every answer was right.'}
        </p>
      </ResultCard>
    );
  }

  return (
    <ResultCard
      title="Fix these first"
      order={order}
      className="gap-1.5"
      aside={
        list.length > SHOWN && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className={cn(FOCUS, ACCENT_INK, '-my-2 h-9 rounded-lg text-xs font-bold')}
          >
            {expanded ? 'Show fewer' : `Show all ${list.length}`}
          </button>
        )
      }
    >
      <Filters
        className="-mx-2"
        value={bucket}
        onChange={setBucket}
        options={[
          { id: 'all', label: 'All', count: all.length },
          ...BUCKETS.map(({ id, label }) => ({
            id,
            label,
            count: analysis.errorBuckets[id],
          })).filter((option) => option.count > 0),
        ]}
      />
      <div className={cn('flex flex-col', expanded && 'max-h-[380px] overflow-y-auto px-2 -mx-2')}>
        {shown.map((item) => (
          <MistakeRow
            key={`${item.questionId}-${item.questionNumber}`}
            item={item}
            onReview={onReview}
          />
        ))}
      </div>
      {analysis.errorBuckets.nearMiss > 0 && (
        <p className={BODY}>In IELTS, a misspelled word gets no mark.</p>
      )}
    </ResultCard>
  );
}
