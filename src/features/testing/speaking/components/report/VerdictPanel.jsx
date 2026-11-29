import { speakingCriterionT, speakingReportT } from '../../utils/speakingReportStrings';
import React from 'react';
import { useReducedMotion } from 'framer-motion';
import { useAuth } from '@/features/auth/context/AuthContext';
import { cn } from '@/lib/cn';
import { Pill } from '@/features/dashboard/components/primitives.jsx';
import { BandLadder } from '@/features/testing/writing/report/components/ResultSlip';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { usePreviousSpeakingBand } from '../../hooks/usePreviousSpeakingBand';
import { formatBandScore } from '../../utils/speakingReportSummary';

export default function VerdictPanel({
  summary,
  criteria,
  holdingBack,
  feedback,
  dateLabel,
  sessionId,
  markedAt,
  language = 'en',
}) {
  const { userProfile } = useAuth();
  const reducedMotion = useReducedMotion();
  const t = reportT(language);
  const copy = speakingReportT(language);
  const previousBand = usePreviousSpeakingBand(userProfile?.id, sessionId, markedAt);
  const rows = criteria
    .filter(({ value }) => Number.isFinite(value))
    .map((criterion) => ({
      id: criterion.key,
      label: speakingCriterionT(copy, criterion.key, criterion.label),
      score: criterion.value,
      isLowest: !holdingBack?.level && criterion.key === holdingBack?.key,
    }));
  return (
    <section
      aria-labelledby="speaking-verdict-title"
      className="@container overflow-hidden rounded-2xl bg-[#17183d] p-4 text-white @md:p-6"
    >
      <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] @3xl:gap-10">
        <div className="min-w-0">
          <h2 id="speaking-verdict-title" className="text-sm font-bold text-[#ccceef]">
            {copy('result')}
          </h2>
          {dateLabel && <p className="mt-1 text-xs text-[#b0b3da]">{dateLabel}</p>}
          <div className="my-4 flex flex-wrap items-end gap-x-3 gap-y-2">
            <span className="text-[56px] font-extrabold leading-[0.84] tracking-[-0.045em] text-white @md:text-[84px]">
              {Number.isFinite(Number(summary.overallScore))
                ? Number(summary.overallScore).toFixed(1)
                : formatBandScore(summary.overallScore)}
            </span>
            <span className="pb-1 text-sm font-bold">
              {copy('ladderOverall')} {copy('bandLabel')}
            </span>
            {summary.isTranscriptEstimate && <Pill tone="warn">Estimate</Pill>}
          </div>
          {previousBand !== null && (
            <p className="mb-3 text-xs text-[#ccceef]">
              Previous Speaking band {formatBandScore(previousBand)}
            </p>
          )}
          {feedback && (
            <div className="border-t border-white/15 pt-3">
              <h3 className="text-sm font-bold text-[#ccceef]">{copy('examiner')}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#ededff]">{feedback}</p>
            </div>
          )}
        </div>
        <BandLadder
          t={t}
          criteria={rows}
          targetBand={userProfile?.target_band_score}
          overallBand={summary.overallScore}
          reducedMotion={reducedMotion}
        />
      </div>
    </section>
  );
}
