import React from 'react';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';
import { ResultCard } from './cardParts';
import { BODY, STRONG, delay } from './cardStyles';

const shortDate = (date) => {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Earlier';
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/** The target only joins the scale when it is near enough to keep the line readable. */
function trendScale(values, target) {
  const top = Math.max(...values);
  const shownTarget = target > top && target - top <= 1.5 ? target : null;
  const low = Math.min(...values);
  const high = shownTarget ?? top;
  const span = Math.max(1, high - low);
  // Percent from the top; the margins leave room for the number labels.
  const y = (value) => 24 + (1 - (value - low) / span) * 38;
  return { y, shownTarget };
}

function TrendPoint({ point, index }) {
  return (
    <li>
      <span
        className={cn(
          'rc-pop absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[rgb(var(--rc-accent))]',
          point.isCurrent
            ? 'h-3 w-3 bg-[rgb(var(--rc-accent))]'
            : 'h-2 w-2 bg-white dark:bg-[#131218]'
        )}
        style={{ left: `${point.x}%`, top: `${point.y}%`, ...delay(500 + index * 90) }}
        aria-hidden="true"
      />
      <span
        className={cn(
          NUM,
          STRONG,
          'absolute -translate-x-1/2 text-xs font-extrabold leading-none',
          point.below ? 'translate-y-2.5' : '-translate-y-[22px]'
        )}
        style={{ left: `${point.x}%`, top: `${point.y}%` }}
      >
        {point.value.toFixed(1)}
      </span>
      <span
        className={cn(BODY, 'absolute bottom-0 -translate-x-1/2 whitespace-nowrap text-[11px]')}
        style={{ left: `${point.x}%` }}
      >
        {point.label}
      </span>
    </li>
  );
}

function TrendChart({ scores, target }) {
  const values = scores.map((entry) => entry.score);
  const { y, shownTarget } = trendScale(values, target);
  const points = scores.map((entry, index) => {
    const beside = [values[index - 1], values[index + 1]].filter((v) => v !== undefined);
    const nearTarget = shownTarget !== null && y(entry.score) - y(shownTarget) < 18;
    return {
      value: entry.score,
      x: 6 + (index / (scores.length - 1)) * 88,
      y: y(entry.score),
      isCurrent: index === scores.length - 1,
      below: nearTarget || beside.every((value) => entry.score <= value),
      label: index === scores.length - 1 ? 'This test' : shortDate(entry.date),
    };
  });
  const line = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="relative min-h-[104px] flex-1">
      {shownTarget !== null && (
        <div className="absolute inset-x-0" style={{ top: `${y(shownTarget)}%` }}>
          <span className="block border-t-2 border-dotted border-slate-300 dark:border-slate-600" />
          <span className={cn(BODY, 'absolute bottom-0.5 right-0 text-[11px] font-bold')}>
            Band {shownTarget.toFixed(1)}
          </span>
        </div>
      )}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="rc-wipe absolute inset-0 h-full w-full"
        style={delay(450)}
        aria-hidden="true"
      >
        <polygon points={`6,82 ${line} 94,82`} fill="rgb(var(--rc-accent) / 0.09)" />
        <polyline
          points={line}
          fill="none"
          stroke="rgb(var(--rc-accent))"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <ol>
        {points.map((point, index) => (
          <TrendPoint key={`${point.label}-${index}`} point={point} index={index} />
        ))}
      </ol>
    </div>
  );
}

const Message = ({ children }) => (
  <p className={cn(BODY, 'flex flex-1 items-center justify-center py-6 text-center')}>{children}</p>
);

export function ScoreTrendCard({ analysis, loading, failed, currentBand, target, order }) {
  const earlier = analysis.history.scores;
  const scores = [...[...earlier].reverse(), { score: Number(currentBand) || 0 }];
  const best = Math.max(...scores.map((entry) => entry.score));

  let body = <TrendChart scores={scores} target={target} />;
  if (loading) {
    body = (
      <div className="min-h-[104px] flex-1 animate-pulse rounded-[10px] bg-[rgb(var(--rc-track)/0.6)]" />
    );
  } else if (failed) {
    body = <Message>History could not be loaded. This result is not affected.</Message>;
  } else if (!earlier.length) {
    body = <Message>This is your first scored attempt. The next one starts your trend.</Message>;
  }

  return (
    <ResultCard
      title="Score trend"
      order={order}
      className="gap-1.5"
      aside={
        earlier.length > 0 && (
          <span className={BODY}>
            Last {scores.length} attempts, best <b className={cn(NUM, STRONG)}>{best.toFixed(1)}</b>
          </span>
        )
      }
    >
      {body}
    </ResultCard>
  );
}
