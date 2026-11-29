import { speakingReportT } from '../../utils/speakingReportStrings';
import React, { useEffect, useRef, useState } from 'react';
import { LoaderCircle, MessageSquareText, RotateCcw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Empty, MUTED, NUM, Panel } from '@/features/dashboard/components/primitives';
import { answerIssues } from '../../utils/speakingReportInsights';
import { formatBandScore } from '../../utils/speakingReportSummary';
import AnswerCard from './AnswerCard';
import { SlidingTabs } from '@/features/testing/writing/report/components/SlidingTabs';
import { TAB_THEME } from '@/features/testing/writing/report/components/reportStyles';
import { QUIET_BUTTON, SECTION_HEADING } from './reportStyles';

function FeedbackStatus({ isGenerating, hasFeedback, error, onRetry }) {
  if (hasFeedback) return null;
  if (isGenerating) {
    return (
      <p className={cn('flex items-center gap-2 px-4 pb-3 text-[12.5px]', MUTED)} role="status">
        <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        Writing your stronger versions. About 20 seconds.
      </p>
    );
  }
  return (
    <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg bg-[#f7f6fd] px-3 py-2 dark:bg-white/[0.04]">
      <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
        {error
          ? 'Answer feedback could not be generated.'
          : 'Each answer gets a stronger version and corrections.'}
      </p>
      <button type="button" className={QUIET_BUTTON} onClick={onRetry}>
        {error ? (
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {error ? 'Try again' : 'Get feedback'}
      </button>
    </div>
  );
}

export default function AnswersSection({
  answers,
  audio,
  basis,
  parts,
  activePart,
  onPartChange,
  activeId,
  rehearsingId,
  onRehearse,
  onCloseRehearsal,
  onSaveRehearsal,
  reanswers,
  flaggedWords,
  isGenerating,
  deepDiveError,
  onRetryDeepDive,
  canRequestFeedback,
  language,
}) {
  const t = speakingReportT(language);
  const panelRef = useRef(null);
  const [panelMin, setPanelMin] = useState(0);
  // The tallest part sets the panel's height, so switching tabs does not shift the page.
  useEffect(() => {
    const node = panelRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      const height = node.getBoundingClientRect().height;
      setPanelMin((current) => (height > current ? Math.ceil(height) : current));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [answers.length]);
  const partsWithAnswers = parts.map((part) => ({
    ...part,
    number: Number(part.key.replace('part', '')),
    count: answers.filter((answer) => answer.part === Number(part.key.replace('part', ''))).length,
  }));
  const current =
    partsWithAnswers.find((part) => part.number === activePart) || partsWithAnswers[0];
  const visible = answers.filter((answer) => answer.part === current.number);
  const hasFeedback = answers.some((answer) => answer.feedback);

  return (
    <Panel className="overflow-hidden" aria-labelledby="speaking-answers-title">
      <div className="px-4 pt-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div>
            <h2 id="speaking-answers-title" className={SECTION_HEADING}>
              {t('answers')}
            </h2>
            <p className={cn('mt-0.5 text-[12.5px]', MUTED)}>
              {answers.length} {answers.length === 1 ? 'answer' : 'answers'} from{' '}
              {partsWithAnswers.filter((part) => part.count > 0).length} of{' '}
              {partsWithAnswers.length} parts
            </p>
          </div>
          <SlidingTabs
            role="tablist"
            label="Test parts"
            value={current.number}
            onChange={onPartChange}
            options={partsWithAnswers.map((part) => ({
              value: part.number,
              label: (
                <>
                  <span className="whitespace-nowrap text-[12.5px] font-bold">
                    Part {part.number}
                  </span>
                  <span
                    className={cn(NUM, 'whitespace-nowrap text-[11px] font-semibold opacity-80')}
                  >
                    {part.band != null
                      ? `band ${formatBandScore(part.band)}`
                      : part.count > 0
                        ? `${part.count} ${part.count === 1 ? 'answer' : 'answers'}`
                        : 'no answer'}
                  </span>
                </>
              ),
            }))}
            className={cn(
              'grid w-full grid-cols-3 gap-0.5 rounded-[11px] p-[3px] sm:w-auto sm:min-w-[300px] sm:max-w-[420px]',
              TAB_THEME.track
            )}
            indicatorClassName={cn('rounded-lg', TAB_THEME.indicator)}
            tabClassName="min-h-9 flex-col rounded-lg px-2 sm:flex-row sm:gap-2"
            activeClassName={TAB_THEME.active}
            idleClassName={TAB_THEME.idle}
          />
        </div>
        {current.observation && (
          <p className="mt-3 border-l-2 border-[#5a63df]/40 py-0.5 pl-3 text-[12.5px] leading-relaxed text-slate-600 dark:border-[#8f97ff]/40 dark:text-slate-300">
            <span className="font-bold text-slate-800 dark:text-slate-100">Examiner view. </span>
            {current.observation}
          </p>
        )}
      </div>

      <div className="mt-3">
        {canRequestFeedback && (
          <FeedbackStatus
            isGenerating={isGenerating}
            hasFeedback={hasFeedback}
            error={deepDiveError}
            onRetry={onRetryDeepDive}
          />
        )}
      </div>

      <div
        ref={panelRef}
        style={{ minHeight: panelMin || undefined }}
        id="speaking-answers-panel"
        role="tabpanel"
        aria-label={`Part ${current.number} answers`}
        className="border-t border-[#eceafa] dark:border-white/[0.07]"
      >
        {visible.length === 0 ? (
          <Empty
            icon={MessageSquareText}
            title={`No answer recorded in Part ${current.number}`}
            message="Skipped parts, or answers that could not be transcribed, don’t appear here."
          />
        ) : (
          visible.map((answer) => (
            <AnswerCard
              key={answer.id}
              answer={answer}
              language={language}
              audio={audio}
              basis={basis}
              issues={answerIssues(answer, basis)}
              flaggedWords={flaggedWords[answer.part] || []}
              isGenerating={isGenerating}
              isActive={activeId === answer.id}
              isRehearsing={rehearsingId === answer.id}
              saved={reanswers[answer.id]}
              onRehearse={() => onRehearse(answer.id)}
              onCloseRehearsal={onCloseRehearsal}
              onSaveRehearsal={(result) => onSaveRehearsal(answer.id, result)}
            />
          ))
        )}
      </div>
    </Panel>
  );
}
