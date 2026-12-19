import React from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/cn';
import { AnswerMapCard, MarkLossCard } from './AnswerMapCards';
import { AnswersCard, BandCard, BandNeedsCard } from './BandCards';
import { STRONG } from './cardStyles';
import { deriveMarkLoss } from './resultInsights';
import {
  deriveAnswerMap,
  deriveBandHistory,
  deriveBandLadder,
  hasTooFewAnswers,
} from './resultOverview';
import { STATUS, deriveResultStats } from './resultStats';
import { useResultHistory } from './useResultHistory';
import TrapStrip from './TrapStrip';

const isLost = (question) => question.status === STATUS.wrong || question.status === STATUS.skipped;

export function TooFewAnswersNote({ stats }) {
  return (
    <div
      className={cn(
        STRONG,
        'rc-up flex items-start gap-2.5 rounded-xl bg-[rgb(var(--rc-skip)/0.16)] px-3.5 py-2.5 text-[13px] leading-[18px]'
      )}
    >
      <Info
        className="mt-px h-4 w-4 shrink-0 text-[rgb(var(--rc-skip-ink))]"
        strokeWidth={2}
        aria-hidden="true"
      />
      <p>
        <b>
          You answered {stats.correct + stats.wrong} of {stats.total}.
        </b>{' '}
        Your score and map are complete. Habits are held back until there is more to read.
      </p>
    </div>
  );
}

/** Two picks drive the map: a pinned question type, and the one under the mouse. */
function useMapState(questions) {
  const [pinned, setPinned] = React.useState(null);
  const [hovered, setHovered] = React.useState(null);
  const [filter, setFilter] = React.useState('all');
  const [picked, setPicked] = React.useState(null);
  const selected =
    questions.find((q) => q.qNum === picked) || questions.find(isLost) || questions[0] || null;
  return {
    pinned,
    setPinned,
    setHovered,
    activeType: hovered ?? pinned,
    filter,
    setFilter,
    selected,
    setPicked,
  };
}

/**
 * Overview owns "what happened": the band and how far the next ones are, how
 * the answers split, and where the marks went. The Analysis tab owns why.
 */
export function OverviewTab({
  testResults,
  testType = 'reading',
  isPremium = false,
  userId,
  sessionId,
  targetBand,
  onOpenQuestion,
  onReviewAnswers,
  listeningTraps,
}) {
  const stats = React.useMemo(() => deriveResultStats(testResults), [testResults]);
  const loss = React.useMemo(() => deriveMarkLoss(testResults, testType), [testResults, testType]);
  const { questions, groups } = React.useMemo(
    () => deriveAnswerMap(testResults, testType),
    [testResults, testType]
  );
  const ladder = React.useMemo(
    () => deriveBandLadder(testResults, testType, targetBand),
    [testResults, testType, targetBand]
  );
  const historyQuery = useResultHistory({ isPremium, userId, testType, sessionId });
  const map = useMapState(questions);

  const reviewWeakest = () => {
    const first = questions.find((q) => q.type === loss.biggest?.type && isLost(q));
    if (first) onOpenQuestion?.(first.qNum);
    else onReviewAnswers?.();
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-3 p-3">
      {hasTooFewAnswers(stats) && <TooFewAnswersNote stats={stats} />}
      <TrapStrip traps={listeningTraps?.traps} onReview={listeningTraps?.onReview} />
      <div className="grid flex-1 gap-3 md:grid-cols-2 lg:auto-rows-fr lg:grid-cols-3">
        <BandCard
          testResults={testResults}
          ladder={ladder}
          history={deriveBandHistory(testResults.bandScore, historyQuery.data)}
          historyLoading={historyQuery.isLoading}
          order={0}
        />
        <AnswersCard testResults={testResults} testType={testType} stats={stats} order={1} />
        <BandNeedsCard
          testResults={testResults}
          testType={testType}
          sessionId={sessionId}
          ladder={ladder}
          weakest={loss.biggest}
          onReview={reviewWeakest}
          order={2}
        />
        <MarkLossCard
          loss={loss}
          questions={questions}
          testType={testType}
          pinned={map.pinned}
          active={map.activeType}
          onPin={map.setPinned}
          onHover={map.setHovered}
          order={3}
        />
        <AnswerMapCard
          className="md:col-span-2"
          groups={groups}
          stats={stats}
          testType={testType}
          selected={map.selected}
          onSelect={map.setPicked}
          filter={map.filter}
          onFilter={map.setFilter}
          activeType={map.activeType}
          onOpen={onOpenQuestion}
          order={4}
        />
      </div>
    </div>
  );
}

export default OverviewTab;
