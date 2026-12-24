import React from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useWritingTestStore } from '@/features/testing/writing/store/useWritingTestStore';
import { deskT } from '@/features/testing/report-desk/deskStrings';
import { useDeskView } from '../desk/useDeskView';
import { WritingDesk } from '../desk/WritingDesk';
import { reportT } from '../reportStrings';
import { useAttemptFacts } from '../useAttemptFacts';
import { useBandModels } from '../useBandModels';
import { useReportContent } from '../useReportContent';
import { useReportDownload } from '../useReportDownload';
import { useAssignEnglishReport, useTranslatedReport } from '../useTranslatedReport';
import { cn } from '@/lib/cn';
import { LanguageNotice, ReportToolbar } from './ReportToolbar';
import { PRIMARY_BUTTON } from './reportStyles';

const HEADER_SIZE = 'min-h-8 rounded-lg px-3 py-1 text-[12.5px]';

/** Revising needs a practice session the coach can save the new draft to. */
const reviseAction = ({ onRevise, coach }) =>
  [onRevise, coach.coachSession?.id, coach.coachTaskType].every(Boolean) ? onRevise : null;

/** After a finished test, another one; while it is still open, back to the draft. */
function NextSteps({ t, onEdit }) {
  if (onEdit)
    return (
      <button type="button" className={cn(PRIMARY_BUTTON, HEADER_SIZE)} onClick={onEdit}>
        {t('editEssay')}
      </button>
    );
  return (
    <Link to="/writing" className={cn(PRIMARY_BUTTON, HEADER_SIZE)}>
      {t('writeAnother')}
    </Link>
  );
}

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
  const { saveFailed, onLanguageChange, coachSession, coachTaskType, toolbarHost } = props;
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
  const revise = reviseAction({ onRevise: props.onRevise, coach });
  const desk = useDeskView({ feedbacks: allFeedbacks, taskType: content.taskType });

  const toolbar = (
    <ReportToolbar
      t={toolbarT}
      onLanguageChange={onLanguageChange}
      onDownloadPdf={download.handleDownloadPdf}
      isDownloadingPdf={download.isDownloadingPdf}
      canDownload={ready}
    >
      <NextSteps t={deskT(toolbarT.language)} onEdit={essay.onEdit} />
    </ReportToolbar>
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
          <div lang={feedbackT.language} dir={feedbackT.rtl ? 'rtl' : 'ltr'}>
            <WritingDesk
              language={feedbackT.language}
              feedbacks={allFeedbacks}
              desk={desk}
              feedback={feedback}
              shown={translation.shown}
              content={content}
              attempt={attempt}
              models={models}
              archived={archived}
              sessionId={sessionId}
              coachSession={coachSession}
              onRevise={revise}
              essay={essay}
            />
          </div>
        )}
      </div>
    </div>
  );
}
