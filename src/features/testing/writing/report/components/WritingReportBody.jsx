import React from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useWritingTestStore } from '@/features/testing/writing/store/useWritingTestStore';
import { reportT } from '../reportStrings';
import { combinedWritingBand } from '../../utils/writingReportModel';
import { useAttemptFacts } from '../useAttemptFacts';
import { useBandModels } from '../useBandModels';
import { useReportContent } from '../useReportContent';
import { useReportDownload } from '../useReportDownload';
import { useAssignEnglishReport, useTranslatedReport } from '../useTranslatedReport';
import { ReportSections } from './ReportSections';
import { LanguageNotice, ReportToolbar } from './ReportToolbar';
import { ResultSlip } from './ResultSlip';

/** Revising needs a practice session the coach can save the new draft to. */
const reviseAction = ({ onRevise, coach }) =>
  [onRevise, coach.coachSession?.id, coach.coachTaskType].every(Boolean) ? onRevise : null;

const NO_ESSAY_ACTIONS = {};

export function WritingReportBody({
  t,
  feedback,
  sessionId,
  archived = false,
  explicitLanguage = false,
  essay = NO_ESSAY_ACTIONS,
  ...props
}) {
  const { saveFailed, onLanguageChange, onShowInEssay, coachSession, coachTaskType, toolbarHost } =
    props;
  const { userProfile } = useAuth();
  const targetBand = userProfile?.target_band_score;
  const allFeedbacks = useWritingTestStore((state) => state.feedbacks);
  const cachedOnly = archived && !explicitLanguage;
  const translation = useTranslatedReport({
    feedback,
    sessionId,
    language: t.language,
    allowCredit: explicitLanguage,
    cachedOnly,
  });
  useAssignEnglishReport(feedback, archived ? null : sessionId, t.language);
  const inRequestedLanguage = ['none', 'ready'].includes(translation.status);
  const showSaved = archived || explicitLanguage || translation.status === 'price_unavailable';
  const restoring = cachedOnly && translation.status === 'loading';
  const ready = inRequestedLanguage || (showSaved && !restoring);
  const feedbackT = inRequestedLanguage ? t : reportT('en');
  const toolbarT = cachedOnly ? feedbackT : t;
  const content = useReportContent({
    feedback,
    shown: translation.shown,
    originalHtml: props.originalHtml,
    sessionId,
    t: feedbackT,
  });
  const models = useBandModels({
    sessionId,
    taskType: content.taskType,
    language: feedbackT.language,
    markedAt: feedback.generatedAt,
  });
  const attempt = useAttemptFacts({
    sessionId,
    markedAt: feedback.generatedAt,
    taskType: content.taskType,
  });
  const download = useReportDownload({
    t: feedbackT,
    sessionId,
    archivedFeedback: archived ? { taskType: content.taskType, feedback: translation.shown } : null,
    targetBand,
    comparisons: () => ({ [content.taskType]: models.loaded() }),
  });
  const coach = { coachSession, coachTaskType };

  const toolbar = (
    <ReportToolbar
      t={toolbarT}
      onLanguageChange={onLanguageChange}
      onDownloadPdf={download.handleDownloadPdf}
      isDownloadingPdf={download.isDownloadingPdf}
      canDownload={ready}
    />
  );

  return (
    <div
      data-writing-report-scroll=""
      className="@container min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
    >
      {toolbarHost && createPortal(toolbar, toolbarHost)}
      <div
        className={
          toolbarHost
            ? '@container mx-auto w-full max-w-[1240px] space-y-3.5 px-3 pb-6 pt-2.5 sm:px-4 sm:pt-3'
            : '@container mx-auto w-full max-w-[1240px] space-y-3.5 px-3 pb-6 pt-3 sm:p-4'
        }
      >
        {!toolbarHost && toolbar}
        <LanguageNotice
          t={t}
          status={translation.status === 'original' ? 'none' : translation.status}
          onViewEnglish={() => onLanguageChange('en')}
          onRetry={translation.retry}
          saveFailed={saveFailed}
        />
        {ready && (
          <div
            className="space-y-3.5"
            lang={feedbackT.language}
            dir={feedbackT.rtl ? 'rtl' : 'ltr'}
          >
            <ResultSlip
              t={feedbackT}
              feedback={translation.shown}
              original={feedback}
              taskType={content.taskType}
              criteria={content.criteria}
              targetBand={targetBand}
              marking={content.marking}
              combinedBand={combinedWritingBand(allFeedbacks)}
              attempt={attempt}
            />
            <ReportSections
              t={feedbackT}
              feedback={feedback}
              content={content}
              models={models}
              archived={archived}
              sessionId={sessionId}
              user={userProfile}
              revise={reviseAction({ onRevise: props.onRevise, coach })}
              onShowInEssay={onShowInEssay}
              coach={coach}
              explained={translation.shown}
              essay={essay}
            />
            <p className="px-1 pb-1 text-[11.5px] leading-4 text-slate-500 dark:text-slate-400">
              {feedbackT('disclaimer')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
