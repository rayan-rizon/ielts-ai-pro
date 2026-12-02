import { speakingCriterionT, speakingReportT } from '../../utils/speakingReportStrings';
import { SpeakingBandComparison } from './SpeakingBandComparison';
import { AnswerPlayback, AnswerPlaybackSkeleton } from './AnswerPlayback';
import React from 'react';
import { Mic } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM, Panel, Pill } from '@/features/dashboard/components/primitives';
import { CRITERION_LABELS } from '../../utils/speakingReportInsights';
import {
  GOAL_BOX,
  GOAL_TITLE,
  NOW_BOX,
  NOW_TITLE,
  PRIMARY_BUTTON,
  TEXT_BUTTON,
} from './reportStyles';

function answerReference(answer) {
  if (answer.isLongTurn) return 'Part 2 talk';
  return `Part ${answer.part}, question ${answer.number}`;
}

export default function TopFixPanel({
  fix,
  onRehearse,
  onShowAnswer,
  audio,
  isGenerating,
  comparison,
  language,
}) {
  const t = speakingReportT(language);
  if (!fix) {
    return (
      <Panel className="h-full justify-center p-5">
        <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
          Your next step appears here once your answers have been analysed.
        </p>
      </Panel>
    );
  }

  const answer = fix.answer;
  const stronger = answer?.feedback?.suggestedAnswer;
  const compare = comparison && answer?.feedback?.sampleBand && comparison.score < 8;

  return (
    <Panel className="relative overflow-hidden p-4 sm:p-5" aria-labelledby="speaking-top-fix-title">
      <span
        className="absolute inset-y-0 left-0 w-[3px] bg-[#5a63df] dark:bg-[#8f97ff]"
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[12px] font-bold text-[#5a63df] dark:text-[#afb5ff]">{t('nextStep')}</p>
        {CRITERION_LABELS[fix.criterion] && (
          <Pill tone="neutral">
            {speakingCriterionT(t, fix.criterion, CRITERION_LABELS[fix.criterion])}
          </Pill>
        )}
      </div>

      <h2
        id="speaking-top-fix-title"
        className="mt-2 text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white sm:text-[26px]"
      >
        {fix.title}
      </h2>
      <p className="mt-2 max-w-[64ch] text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
        {fix.body}
      </p>
      {fix.evidence && (
        <p className={cn('mt-2 text-[12px] font-semibold', MUTED)}>{fix.evidence}</p>
      )}

      {answer && (
        <div className="mt-4">
          <p className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
            {answerReference(answer)}
            {answer.question && (
              <span className="block break-words text-[13px] text-slate-800 dark:text-slate-100">
                {answer.question}
              </span>
            )}
          </p>
          <div
            className={cn(
              'mt-2 grid gap-2',
              (compare || stronger || isGenerating) && 'md:grid-cols-2'
            )}
          >
            <figure className={cn('min-w-0 rounded-lg p-3', NOW_BOX)}>
              <figcaption
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 text-[12px] font-extrabold',
                  NOW_TITLE
                )}
              >
                {t('youSaid')}
                <span className={cn(NUM, 'font-semibold')}>
                  {t('wordsCount', { count: answer.words })}
                </span>
              </figcaption>
              <blockquote
                dir="ltr"
                lang="en"
                className="mt-1 break-words text-[13px] leading-relaxed text-slate-800 dark:text-slate-100"
              >
                {answer.text}
              </blockquote>
              {audio?.loading && answer.turnIds?.length > 0 ? (
                <div className="mt-2">
                  <AnswerPlaybackSkeleton />
                </div>
              ) : (
                audio?.clips
                  .filter((clip) => answer.turnIds?.includes(clip.turnId))
                  .map((clip) => (
                    <div key={clip.turnId} className="mt-2">
                      <AnswerPlayback clip={clip} audio={audio} />
                    </div>
                  ))
              )}
            </figure>
            {isGenerating && !compare && !stronger && (
              <figure
                className={cn('min-w-0 rounded-lg p-3', GOAL_BOX)}
                role="status"
                aria-busy="true"
              >
                <figcaption className={cn('text-[12px] font-extrabold', GOAL_TITLE)}>
                  Preparing answer feedback…
                </figcaption>
                <div className="mt-2.5 space-y-2" aria-hidden="true">
                  <div className="h-3.5 w-full animate-pulse rounded bg-[#16966c]/15 dark:bg-[#7fe0bb]/15" />
                  <div className="h-3.5 w-11/12 animate-pulse rounded bg-[#16966c]/15 dark:bg-[#7fe0bb]/15" />
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-[#16966c]/15 dark:bg-[#7fe0bb]/15" />
                </div>
              </figure>
            )}
            {!isGenerating && compare && (
              <SpeakingBandComparison
                key={answer.id}
                sessionId={comparison.sessionId}
                feedback={answer.feedback}
                language={comparison.language}
                score={comparison.score}
              />
            )}
            {!isGenerating && !compare && stronger && (
              <figure className={cn('min-w-0 rounded-lg p-3', GOAL_BOX)}>
                <figcaption className={cn('text-[12px] font-extrabold', GOAL_TITLE)}>
                  {answer.feedback?.sampleBand
                    ? `Band ${answer.feedback.sampleBand}`
                    : t('strongerAnswer')}
                </figcaption>
                <blockquote
                  dir="ltr"
                  lang="en"
                  className="mt-1 break-words text-[13px] leading-relaxed text-slate-800 dark:text-slate-100"
                >
                  {stronger}
                </blockquote>
              </figure>
            )}
          </div>
        </div>
      )}

      {answer && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className={PRIMARY_BUTTON} onClick={() => onRehearse(answer.id)}>
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            {t('tryAgainAnswer')}
          </button>
          {answer.feedback && (
            <button type="button" className={TEXT_BUTTON} onClick={() => onShowAnswer(answer.id)}>
              {t('fullAnswer')}
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}
