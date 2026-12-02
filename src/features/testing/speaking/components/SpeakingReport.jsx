import { speakingReportAudioEnabled } from '../utils/speakingReportConfig';
import { normalizeSpeakingDeepDive } from '../utils/speakingDeepDive';
import {
  useSpeakingReportLanguage,
  SPEAKING_TRANSLATION_ENABLED,
} from '../hooks/useSpeakingReportLanguage';
import {
  SpeakingLanguageControl,
  SpeakingTranslationNotice,
} from './report/SpeakingLanguageControl';
import { useSpeakingReportAudio } from '../hooks/useSpeakingReportAudio';
import { SpeakingRecordingNote } from './report/AnswerPlayback';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { toast } from 'sonner';

import XPNotification from '@/components/XPNotification';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { cn } from '@/lib/cn';
import { TooltipProvider } from '@/components/ui/tooltip';
import { MUTED, PANEL, Pill, TITLE } from '@/features/dashboard/components/primitives';

import AskAiCoachButton from '@/features/ai-coach/components/AskAiCoachButton';
import SpeakingAnalysis from './SpeakingAnalysis';
import SpeakingReportBody from './SpeakingReportBody';
import SpeakingReportErrorState from './SpeakingReportErrorState';
import ReportHeader from './report/ReportHeader';
import { PRIMARY_BUTTON, QUIET_BUTTON } from './report/reportStyles';
import { buildSpeakingReport } from '../utils/buildSpeakingReport';
import { normalizePractice, planWeek, savePracticeState } from '../utils/speakingReportPractice';

function InsufficientEvidence({ finalEvaluation }) {
  return (
    <div className={cn(PANEL, 'p-5')} role="status" data-testid="insufficient-speaking-evidence">
      <Pill tone="warn">No band assigned</Pill>
      <h2 className={cn(TITLE, 'mt-3 text-lg')}>More speaking evidence is needed</h2>
      <p className={cn(MUTED, 'mt-2 max-w-2xl text-sm leading-6')}>{finalEvaluation.feedback}</p>
      <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
        {finalEvaluation.targetBandTips}
      </p>
      <Link to="/speaking" className={cn(PRIMARY_BUTTON, 'mt-4')}>
        Choose a speaking test
      </Link>
    </div>
  );
}

function AskAvaAboutReport({ sessionId }) {
  if (!sessionId) return null;
  return (
    <AskAiCoachButton
      compact
      showAvatar
      label="Ask Ava about this report"
      draft="Which Speaking criterion should I work on first, and how?"
      sourceReference={{ type: 'test_session', id: sessionId }}
      className="h-9"
    />
  );
}

function useReportDate(testDate, generatedAt) {
  const date = new Date(testDate || generatedAt || NaN);
  if (Number.isNaN(date.getTime())) return { label: '', iso: '', date: null };
  return {
    label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    iso: date.toISOString(),
    date,
  };
}

export default function SpeakingReport({
  finalEvaluation,
  isEvaluating,
  evaluationError,
  onRetryEvaluation,
  showConfetti,
  onConfettiComplete,
  showXPNotification,
  earnedXP,
  onXPComplete,
  testTitle,
  testDate,
  testId,
  sessionId,
  savedPractice,
  partTwoTopic,
  partQuestions,
  allPartsConversation,
  allPartsPronunciation,
  detailedFeedback,
  freshReport = false,
  isGeneratingDetailed: isGeneratingDetailedProp,
  deepDiveError,
  onRetryDeepDive,
  loadingMessage,
}) {
  const { width, height } = useWindowSize();
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [activePart, setActivePart] = useState(1);
  const [activeId, setActiveId] = useState(null);
  const [rehearsingId, setRehearsingId] = useState(null);
  const [scrollRequest, setScrollRequest] = useState(0);
  const [practice, setPractice] = useState(() => normalizePractice(savedPractice));
  const practiceRef = useRef(practice);
  const pendingScrollRef = useRef(null);

  const isGeneratingDetailed = isGeneratingDetailedProp;
  const questionsKey = JSON.stringify(partQuestions || null);
  const reportDate = useReportDate(testDate, finalEvaluation?.generatedAt);

  const reportLanguageEnabled =
    SPEAKING_TRANSLATION_ENABLED &&
    Boolean(
      sessionId && finalEvaluation && finalEvaluation.assessmentStatus !== 'insufficient_evidence'
    );
  const normalizedDetailed = useMemo(
    () => normalizeSpeakingDeepDive(detailedFeedback),
    [detailedFeedback]
  );
  const sourceReport = useMemo(
    () => ({ finalEvaluation, detailedFeedback: { questions: normalizedDetailed } }),
    [finalEvaluation, normalizedDetailed]
  );
  const translation = useSpeakingReportLanguage({
    sessionId,
    fresh: freshReport,
    enabled: reportLanguageEnabled,
    report: sourceReport,
  });
  const translated = translation.shown;
  const { shownLanguage } = translation;
  const report = useMemo(
    () =>
      buildSpeakingReport({
        finalEvaluation: translated.finalEvaluation,
        allPartsConversation,
        allPartsPronunciation,
        detailedFeedback: translated.detailedFeedback,
        partTwoTopic,
        partQuestions,
        language: shownLanguage,
      }),
    [
      translated.finalEvaluation,
      allPartsConversation,
      allPartsPronunciation,
      translated.detailedFeedback,
      partTwoTopic,
      questionsKey,
      shownLanguage,
      // partQuestions is compared by value through questionsKey.
    ]
  );

  const hasRecordedAnswers = report?.answers.some((answer) => answer.turnIds?.length) ?? false;
  const audio = useSpeakingReportAudio(sessionId, speakingReportAudioEnabled && hasRecordedAnswers);

  const week = useMemo(() => planWeek(reportDate.iso || new Date()), [reportDate.iso]);

  // Scroll after the part tab has rendered the target answer.
  useEffect(() => {
    const id = pendingScrollRef.current;
    if (!id) return;
    pendingScrollRef.current = null;
    const node = document.getElementById(`answer-${id}`);
    if (!node) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    node.focus({ preventScroll: true });
  }, [scrollRequest]);

  const focusAnswer = useCallback(
    (id, { rehearse = false } = {}) => {
      const answer = report?.answers.find((item) => item.id === id);
      if (!answer) return;
      pendingScrollRef.current = id;
      setActivePart(answer.part);
      setActiveId(id);
      if (rehearse) setRehearsingId(id);
      setScrollRequest((count) => count + 1);
    },
    [report]
  );

  const persistPractice = useCallback(
    (next) => {
      practiceRef.current = next;
      setPractice(next);
      if (!sessionId) return;
      savePracticeState(sessionId, next).catch((error) => {
        console.error(error);
        toast.error('Your practice progress could not be saved', {
          description: 'Check your connection. It will save with your next change.',
        });
      });
    },
    [sessionId]
  );

  const toggleDay = useCallback(
    (drillId, dayKey) => {
      const current = practiceRef.current;
      const done = current.days[drillId] || [];
      const nextDone = done.includes(dayKey)
        ? done.filter((key) => key !== dayKey)
        : [...done, dayKey];
      persistPractice({ ...current, days: { ...current.days, [drillId]: nextDone } });
    },
    [persistPractice]
  );

  const saveRehearsal = useCallback(
    (answerId, result) => {
      const current = practiceRef.current;
      persistPractice({ ...current, reanswers: { ...current.reanswers, [answerId]: result } });
    },
    [persistPractice]
  );

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const { downloadSpeakingReportPdf } = await import('../utils/speakingReportPdf');
      const hasTranslation = translation.status === 'ready';
      const printable = hasTranslation
        ? report
        : buildSpeakingReport({
            finalEvaluation,
            allPartsConversation,
            allPartsPronunciation,
            detailedFeedback: normalizedDetailed,
            partTwoTopic,
            partQuestions,
          });
      await downloadSpeakingReportPdf({
        finalEvaluation: hasTranslation ? translated.finalEvaluation : finalEvaluation,
        language: hasTranslation ? shownLanguage : 'en',
        testTitle,
        report: printable,
        dateLabel: reportDate.label,
        week,
        practiceDays: practiceRef.current.days,
      });
      toast.success('Speaking report downloaded');
    } catch (error) {
      console.error(error);
      toast.error('The PDF could not be created', { description: 'Try again in a moment.' });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  if (isEvaluating) return <SpeakingAnalysis loadingMessage={loadingMessage} />;

  if (evaluationError) {
    return (
      <SpeakingReportErrorState
        evaluationError={evaluationError}
        onRetryEvaluation={onRetryEvaluation}
      />
    );
  }

  if (!finalEvaluation || !report) return null;

  if (translation.restoring)
    return <SpeakingAnalysis loadingMessage={reportT(translation.language)('loadingPreference')} />;

  const insufficient = finalEvaluation.assessmentStatus === 'insufficient_evidence';

  return (
    <div
      data-testid="speaking-report-scroll"
      className="custom-scrollbar relative isolate h-full min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-[#f8f8fb] px-3 py-3 dark:bg-[#08080a] sm:px-4 sm:py-4 lg:px-6 lg:py-5"
    >
      {showConfetti && (
        <Confetti
          width={width}
          height={height}
          numberOfPieces={160}
          recycle={false}
          onConfettiComplete={onConfettiComplete}
          colors={['#5a63df', '#8f97ff', '#16966c', '#ffffff']}
          style={{ pointerEvents: 'none', zIndex: 200 }}
        />
      )}

      <XPNotification
        show={showXPNotification}
        xp={earnedXP?.xp || 0}
        bonus={earnedXP?.bonus || 0}
        streak={earnedXP?.streak || 0}
        onComplete={onXPComplete}
      />

      <TooltipProvider delayDuration={150}>
        <main
          lang={shownLanguage}
          dir={reportT(shownLanguage).rtl ? 'rtl' : 'ltr'}
          className="mx-auto grid w-full max-w-[1180px] grid-cols-12 gap-3"
        >
          <div className="col-span-12 min-w-0">
            <ReportHeader
              testTitle={testTitle}
              language={shownLanguage}
              dateLabel={insufficient ? reportDate.label : undefined}
              dateTime={reportDate.iso}
              languageControl={
                reportLanguageEnabled ? <SpeakingLanguageControl translation={translation} /> : null
              }
              onDownloadPdf={handleDownloadPdf}
              isDownloadingPdf={isDownloadingPdf}
            />
          </div>

          {reportLanguageEnabled && <SpeakingTranslationNotice translation={translation} />}

          {insufficient ? (
            <div className="col-span-12">
              <InsufficientEvidence finalEvaluation={finalEvaluation} />
            </div>
          ) : (
            <SpeakingReportBody
              report={report}
              audio={audio}
              canCompare={reportLanguageEnabled}
              language={shownLanguage}
              testId={testId}
              sessionId={sessionId}
              evaluation={{
                marking: finalEvaluation.generatedAt,
                feedback: translated.finalEvaluation.feedback,
                dateLabel: reportDate.label,
                isGeneratingDetailed,
                deepDiveError,
                onRetryDeepDive,
              }}
              answers={{
                activeId,
                activePart,
                changePart: setActivePart,
                rehearsingId,
                focusAnswer,
                rehearse: (id) => focusAnswer(id, { rehearse: true }),
                closeRehearsal: () => setRehearsingId(null),
                saveRehearsal,
              }}
              schedule={{ practice, week, toggleDay }}
            />
          )}

          <nav
            className="col-span-12 flex flex-col-reverse gap-2 border-t border-[#e4e2f0] pt-4 dark:border-white/[0.07] sm:flex-row sm:justify-end"
            aria-label="Next"
          >
            <AskAvaAboutReport sessionId={insufficient ? null : sessionId} />
            <Link to="/dashboard" className={QUIET_BUTTON}>
              Back to dashboard
            </Link>
            <Link to="/speaking" className={PRIMARY_BUTTON}>
              Take another speaking test
            </Link>
          </nav>
          <SpeakingRecordingNote state={audio.state} expiresAt={audio.expiresAt} />
        </main>
      </TooltipProvider>
    </div>
  );
}
