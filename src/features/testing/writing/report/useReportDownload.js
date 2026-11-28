import { useState } from 'react';
import { toast } from 'sonner';
import { useWritingTestStore } from '@/features/testing/writing/store/useWritingTestStore';
import { hasReportText, translateReport } from './useTranslatedReport';

/** Collects each task's actual feedback language for its PDF notice. */
async function pdfFeedback(feedbacks, sessionId, language) {
  const entries = await Promise.all(
    Object.entries(feedbacks || {}).map(async ([task, original]) => {
      if (!hasReportText(original, language)) return { task, feedback: original };
      const feedback = await translateReport(original, sessionId, language).catch(() => original);
      return { task, feedback, language: feedback === original ? 'en' : language };
    })
  );
  return {
    feedbacks: Object.fromEntries(entries.map(({ task, feedback }) => [task, feedback])),
    feedbackLanguages: Object.fromEntries(entries.map((entry) => [entry.task, entry.language])),
  };
}

function archivedPdfFeedback(feedbacks, opened, language) {
  const visibleFeedbacks = { ...feedbacks, [opened.taskType]: opened.feedback };
  return {
    feedbacks: visibleFeedbacks,
    feedbackLanguages: Object.fromEntries(
      Object.keys(visibleFeedbacks).map((task) => [
        task,
        task === opened.taskType ? language : 'en',
      ])
    ),
  };
}

/** Builds the PDF in the report's language, with any comparisons already opened. */
export function useReportDownload({ t, sessionId, targetBand, comparisons, archivedFeedback }) {
  const allFeedbacks = useWritingTestStore((state) => state.feedbacks);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const { downloadWritingReportPdf } = await import('../utils/writingReportPdf');
      const report = archivedFeedback
        ? archivedPdfFeedback(allFeedbacks, archivedFeedback, t.language)
        : await pdfFeedback(allFeedbacks, sessionId, t.language);
      await downloadWritingReportPdf({
        ...report,
        drafts: useWritingTestStore.getState().drafts,
        language: t.language,
        targetBand,
        comparisons: comparisons(),
      });
      toast.success(t('pdfDone'));
    } catch (err) {
      console.error(err);
      toast.error(t('pdfFailed'), { description: t('pdfRetry') });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return { isDownloadingPdf, handleDownloadPdf };
}
