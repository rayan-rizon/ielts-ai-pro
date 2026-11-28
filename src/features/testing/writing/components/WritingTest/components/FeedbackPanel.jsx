import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useWritingTestStore } from '../../../store/useWritingTestStore';
import { AnimatePresence } from 'framer-motion';
import { LanguagePromptDialog } from '../../../report/components/LanguagePromptDialog';
import { ReportErrorState } from '../../../report/components/ReportErrorState';
import { WritingReportBody } from '../../../report/components/WritingReportBody';
import { reportT } from '../../../report/reportStrings';
import { reportFontFamily, useReportFonts } from '../../../report/useReportFonts';
import { useReportLanguage } from '../../../report/useReportLanguage';
import { taskTypeOf } from '../../../utils/writingReportModel';
import WritingAnalysis from './WritingAnalysis';

function useArchivedReport(feedback) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const fromHistory = ['view', 'view-results'].some((key) => params.get(key) === 'true');
  const freshlyEvaluated = useWritingTestStore((state) =>
    state.freshlyEvaluatedFeedbacks.includes(feedback)
  );
  return fromHistory || !freshlyEvaluated;
}

function usePanelLanguage(feedback, sessionId, showsReport, archived) {
  const preference = useReportLanguage();
  const [override, setOverride] = useState(null);
  const defaultLanguage = archived ? 'en' : preference.language;
  const scope = `${sessionId}:${taskTypeOf(feedback)}:${feedback?.generatedAt || ''}:${defaultLanguage}`;
  const language = override?.scope === scope ? override.language : defaultLanguage;
  const t = reportT(showsReport ? language : 'en');
  useReportFonts(t.language);
  return { preference, t, change: (language) => setOverride({ scope, language }) };
}

function ReportLanguageGate({ preference, t, archived, ...props }) {
  const [pendingChoice, setPendingChoice] = useState(false);
  const choose = async (language) => {
    setPendingChoice(true);
    if (await preference.choose(language)) setPendingChoice(false);
  };

  if (archived) return <WritingReportBody t={t} archived {...props} />;
  if (preference.needsChoice || pendingChoice)
    return <LanguagePromptDialog saveFailed={preference.saveFailed} onChoose={choose} />;
  if (preference.preparing)
    return (
      <p role="status" className="p-4 text-sm">
        {t('loadingPreference')}
      </p>
    );
  return <WritingReportBody t={t} saveFailed={preference.saveFailed} {...props} />;
}

export function FeedbackPanel({
  feedback,
  isAnalyzing,
  feedbackError,
  handleGetFeedback,
  loadingMessage,
  onShowInEssay,
  onRevise,
  coachSession,
  coachTaskType,
  originalHtml,
  reportSessionId,
  essay,
  toolbarHost,
}) {
  const showsReport = Boolean(feedback && !isAnalyzing && !feedbackError);
  const archived = useArchivedReport(feedback);
  const { preference, t, change } = usePanelLanguage(
    feedback,
    reportSessionId,
    showsReport,
    archived
  );

  if (!feedback && !isAnalyzing && !feedbackError) return null;

  return (
    <div
      id="feedback-section"
      lang={t.language}
      dir={t.rtl ? 'rtl' : 'ltr'}
      style={{ fontFamily: reportFontFamily(t.language) }}
      className="flex h-full min-h-0 flex-col bg-[#f7f6fd] text-slate-900 dark:bg-[#08080a] dark:text-white"
    >
      <AnimatePresence mode="wait">
        {isAnalyzing && <WritingAnalysis loadingMessage={loadingMessage} />}
        {!isAnalyzing && feedbackError && (
          <ReportErrorState feedbackError={feedbackError} handleGetFeedback={handleGetFeedback} />
        )}
        {showsReport && (
          <ReportLanguageGate
            t={t}
            feedback={feedback}
            sessionId={reportSessionId}
            preference={preference}
            archived={archived}
            onLanguageChange={change}
            onShowInEssay={onShowInEssay}
            onRevise={onRevise}
            coachSession={coachSession}
            coachTaskType={coachTaskType}
            originalHtml={originalHtml}
            essay={essay}
            toolbarHost={toolbarHost}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
