import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, PenLine } from 'lucide-react';
import { cn } from '@/lib/cn';
import ConfettiCelebration from '@/components/ConfettiCelebration';
import XPNotification from '@/components/XPNotification';
import PremiumLoading from '@/components/ui/PremiumLoading';
import ErrorBoundary from '@/components/shared/ErrorBoundary';
import { MUTED, PANEL } from '@/features/dashboard/components/primitives';
import { WritingHeader } from '../components/WritingTest/components/WritingHeader';
import { TaskPanel } from '../components/WritingTest/components/TaskPanel';
import { WritingEditor } from '../components/WritingTest/components/WritingEditor';
import { FeedbackPanel } from '../components/WritingTest/components/FeedbackPanel';
import { WritingRevisionEditor } from '../components/WritingTest/components/WritingCoach';
import { WritingDialogs } from '../components/WritingTest/components/WritingDialogs';
import { WritingTestProvider } from '../components/WritingTest/context/WritingTestContext';
import { useWritingTaskLogic } from '../components/WritingTest/hooks/useWritingTaskLogic';
import { useWritingTestStore } from '../store/useWritingTestStore';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { useOpenWritingTask, useTaskLocked } from '@/features/testing/writing/useOpenWritingTask';
import { OpenTaskNote } from '../components/WritingTest/components/OpenTaskNote';
import { TAB_THEME } from '../report/components/reportStyles';
import { SlidingTabs } from '../report/components/SlidingTabs';
import { ReportReturnBar } from '../report/components/ReportReturnBar';
import { reportDate } from '../report/resultFacts';
import { combinedWritingBand } from '../utils/writingReportModel';
import { LanguagePromptDialog } from '../report/components/LanguagePromptDialog';

const MemoizedWritingHeader = React.memo(WritingHeader);
const MemoizedTaskPanel = React.memo(TaskPanel);
const MemoizedWritingEditorPane = React.memo(WritingEditorPane);
const MemoizedFeedbackPanel = React.memo(FeedbackPanel);

function WritingErrorScreen({ error }) {
  return (
    <div
      className="min-h-screen bg-[#f7f6fd] dark:bg-[#08080a] flex items-center justify-center p-6"
      data-oid="7.ph7ms"
    >
      <div className={cn(PANEL, 'max-w-md w-full rounded-2xl p-8 text-center space-y-4')}>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50" data-oid="8rmw5n1">
          Task Not Available
        </h2>
        <p className={MUTED} data-oid="0n6sb4p">
          {error}
        </p>
        <button
          onClick={() => window.history.back()}
          className="px-6 py-2 bg-[#5661e9] text-white rounded-lg hover:bg-[#4853d6] transition-colors"
          data-oid="jkb2hob"
        >
          Go Back
        </button>
      </div>
    </div>
  );
}

function useWritingInitialTaskPanelState(hasFeedbackPane) {
  const [showTask, setShowTask] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const isViewMode = urlParams.get('view') === 'true' || urlParams.get('view-results') === 'true';
    const existingFeedback = useWritingTestStore.getState().currentFeedback;
    return !isViewMode && !existingFeedback;
  });

  useEffect(() => {
    if (hasFeedbackPane) {
      if (showTask) setShowTask(false);
      return;
    }
    if (!showTask) setShowTask(true);
  }, [hasFeedbackPane, showTask]);

  return [showTask, setShowTask];
}

function WritingMobileTabToggle({ activeTab, onTabChange, wordCount, targetLimit }) {
  const tabs = [
    { id: 'question', label: 'Question', icon: BookOpen },
    {
      id: 'editor',
      label: `Essay (${wordCount}/${targetLimit || 150}w)`,
      icon: PenLine,
    },
  ];

  return (
    <div className="flex items-center justify-center w-full px-3 py-1.5 bg-white dark:bg-[#131315] border-b border-[#e4e2f0] dark:border-white/[0.07] md:hidden z-30 shrink-0">
      <SlidingTabs
        role="tablist"
        label="Writing view"
        value={activeTab}
        onChange={onTabChange}
        options={tabs.map(({ id, label, icon: Icon }) => ({
          value: id,
          label: (
            <>
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </>
          ),
        }))}
        className={cn('w-full rounded-lg p-0.5', TAB_THEME.track)}
        indicatorClassName={cn('rounded-md', TAB_THEME.indicator)}
        tabClassName="min-h-9 min-w-0 flex-1 rounded-md px-2 text-xs font-bold"
        activeClassName={TAB_THEME.active}
        idleClassName={TAB_THEME.idle}
      />
    </div>
  );
}

/** What each report layout needs to know about the attempt being read. */
function attemptProps(testMode, session, activeType) {
  return {
    // The coach is practice-only; translation and comparison work in exams too.
    coachSession: testMode !== 'exam' ? session : null,
    coachTaskType: activeType,
    reportSessionId: session?.id,
  };
}

/**
 * What the page header shows while a report is open, or null when it is not.
 * With both tasks marked, the report switches between them itself.
 */
function useReportHeader({ shown, hostRef }) {
  const feedback = useWritingTestStore((state) => state.currentFeedback);
  const feedbacks = useWritingTestStore((state) => state.feedbacks);
  const finished = useTaskLocked();
  const generatedAt = feedback?.generatedAt;
  return useMemo(
    () =>
      shown
        ? {
            hostRef,
            finished,
            hasTaskTabs: combinedWritingBand(feedbacks) !== null,
            dateLabel: reportDate(generatedAt, 'en'),
          }
        : null,
    [shown, hostRef, finished, feedbacks, generatedAt]
  );
}

/** Which view of a marked task is open, and whether its rewrite was asked for. */
function useReportViews({ hasFeedbackPane }) {
  const [viewMode, setViewMode] = useState('report');
  const showResults = useCallback(() => {
    showReportedTask();
    setViewMode('report');
  }, []);
  const [reviseRequest, setReviseRequest] = useState(0);
  const handleRevise = useCallback(() => {
    setViewMode('edit');
    setReviseRequest(Date.now());
  }, []);

  useEffect(() => {
    if (hasFeedbackPane) setViewMode('report');
  }, [hasFeedbackPane]);

  return {
    viewMode,
    chooseView: setViewMode,
    reviseRequest,
    showResults,
    revise: handleRevise,
  };
}

function WritingTaskContent() {
  const { userProfile: authUser } = useAuth();
  const logic = useWritingTaskLogic(authUser);
  const isMobile = useIsMobile();

  const currentFeedback = useWritingTestStore((state) => state.currentFeedback);
  const isAnalyzing = useWritingTestStore((state) => state.isAnalyzing);
  const feedbackError = useWritingTestStore((state) => state.feedbackError);
  const activeType = useWritingTestStore((state) => state.activeType) || 'Task 1';
  const wordCount = useWritingTestStore((state) => state.wordCount);
  const targetLimit = activeType === 'Task 2' ? 250 : 150;

  const {
    task,
    isLoading,
    loadingMessage,
    showSample,
    setShowSample,
    error,
    initialize,
    handleGetFeedback,
    handleSwitchTask,
    showConfetti,
    showXPNotification,
    earnedXP,
    setShowConfetti,
    setShowXPNotification,
    testMode,
    selectedMode,
    setSelectedMode,
    examEligibility,
    isAwaitingStart,
    isStarting,
    handleStartTest,
    isCompleted,
    setShowSubmitDialog,
  } = logic;
  const hasFeedbackPane =
    Boolean(currentFeedback || isAnalyzing || feedbackError) &&
    (testMode !== 'exam' || isCompleted);

  const [showTask] = useWritingInitialTaskPanelState(hasFeedbackPane);
  const [mobileTab, setMobileTab] = useState('question');
  const views = useReportViews({ hasFeedbackPane });
  const { viewMode, chooseView, reviseRequest } = views;
  const [toolbarHost, setToolbarHost] = useState(null);
  const reportShown = [
    hasFeedbackPane,
    viewMode === 'report',
    currentFeedback,
    !isAnalyzing,
    !feedbackError,
  ].every(Boolean);
  const reportHeader = useReportHeader({ shown: reportShown, hostRef: setToolbarHost });
  const showTaskPanel = showTask && !hasFeedbackPane;

  useEffect(() => {
    initialize();
  }, [initialize]);

  if (error) {
    return <WritingErrorScreen error={error} />;
  }

  if (isLoading || !task) {
    return <PremiumLoading message="Loading writing task..." />;
  }

  return (
    <div
      className="flex min-h-0 h-full w-full flex-col overflow-hidden bg-[#f7f6fd] relative dark:bg-[#08080a]"
      data-oid="ypz5..c"
    >
      <LanguagePromptDialog {...logic.languagePrompt} open={Boolean(logic.languagePrompt)} />
      <MemoizedWritingHeader
        task={task}
        handleGetFeedback={handleGetFeedback}
        handleSwitchTask={handleSwitchTask}
        testMode={testMode}
        onSubmit={() => setShowSubmitDialog(true)}
        onViewResults={views.showResults}
        isAwaitingStart={isAwaitingStart}
        selectedMode={selectedMode}
        onModeChange={setSelectedMode}
        examEligibility={examEligibility}
        onStart={handleStartTest}
        isStarting={isStarting}
        report={reportHeader}
        data-oid=".3a0f71"
      />

      {/* Mobile Mode Switcher when testing/practicing */}
      {!hasFeedbackPane && (
        <WritingMobileTabToggle
          activeTab={mobileTab}
          onTabChange={setMobileTab}
          wordCount={wordCount}
          targetLimit={targetLimit}
        />
      )}

      <div
        className={cn(
          'relative mx-auto flex min-h-0 w-full max-w-[1920px] flex-1 flex-col overflow-hidden transition-all duration-300',
          hasFeedbackPane ? 'md:flex-col' : 'md:flex-row',
          isAwaitingStart && 'pointer-events-none select-none blur-[3px] opacity-75'
        )}
        aria-disabled={isAwaitingStart || undefined}
        inert={isAwaitingStart}
        data-oid="50emge."
      >
        {/* On Mobile during test: show TaskPanel if mobileTab === 'question' */}
        {/* On Desktop during test: show TaskPanel if showTaskPanel */}
        {((isMobile && !hasFeedbackPane && mobileTab === 'question') ||
          (!isMobile && showTaskPanel)) && (
          <MemoizedTaskPanel
            task={task}
            showSample={showSample}
            setShowSample={setShowSample}
            allowSample={testMode !== 'exam' || isCompleted}
            onSwitchToEditor={isMobile ? () => setMobileTab('editor') : undefined}
            data-oid="oxbs3rj"
          />
        )}

        {/* On Mobile during test: show Editor if mobileTab === 'editor' */}
        {/* In feedback mode or desktop: render EditorPane */}
        {((isMobile && !hasFeedbackPane && mobileTab === 'editor') ||
          (isMobile && hasFeedbackPane) ||
          !isMobile) && (
          <MemoizedWritingEditorPane
            task={task}
            testMode={testMode}
            hasFeedback={hasFeedbackPane}
            viewMode={viewMode}
            setViewMode={chooseView}
            toolbarHost={toolbarHost}
            showSample={showSample}
            setShowSample={setShowSample}
            handleRevise={views.revise}
            reviseRequest={reviseRequest}
            handleGetFeedback={handleGetFeedback}
            loadingMessage={loadingMessage}
            {...attemptProps(testMode, logic.session, activeType)}
            data-oid="xaa39j6"
          />
        )}
      </div>

      <WritingDialogs logic={logic} data-oid=":-fg:99" />

      <ConfettiCelebration
        show={showConfetti}
        onComplete={() => setShowConfetti(false)}
        data-oid="lav_l9b"
      />

      <XPNotification
        show={showXPNotification}
        xp={earnedXP.xp}
        bonus={earnedXP.bonus}
        streak={earnedXP.streak}
        onComplete={() => setShowXPNotification(false)}
        data-oid="3w2va_q"
      />
    </div>
  );
}

/** The reviewed task, when the one on screen has no report to show. */
function showReportedTask() {
  const { currentFeedback, feedbacks, switchTaskFull } = useWritingTestStore.getState();
  if (currentFeedback) return;
  const reported = Object.keys(feedbacks).find((type) => feedbacks[type]);
  if (reported) switchTaskFull(reported);
}

/** What the report's essay can do: open the editor, show the question, apply a fix. */
function useEssayActions({ writing, setWriting, feedback, ...actions }) {
  const onApplyCorrection = useCallback(
    (annotation) => {
      const source = writing || feedback?.originalSource;
      if (!annotation.replacementText || !source?.includes(annotation.originalText)) return;
      setWriting(source.replace(annotation.originalText, annotation.replacementText));
    },
    [feedback, writing, setWriting]
  );
  return { ...actions, onApplyCorrection };
}

/** Reading and writing views keep a comfortable line length in the single panel. */
const COLUMN = 'mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col';

function QuestionViewPane({ task, showSample, setShowSample }) {
  return (
    <div className="flex-1" data-oid="2zns8ok">
      <MemoizedTaskPanel
        task={task}
        showSample={showSample}
        setShowSample={setShowSample}
        isInset={true}
        data-oid="jx93n_u"
      />
    </div>
  );
}

function WritingPaneMotion({ animated, direction, children }) {
  return (
    <motion.div
      initial={animated ? { opacity: 0, x: direction * 12, y: direction === 0 ? 4 : 0 } : false}
      animate={animated ? { opacity: 1, x: 0, y: 0 } : undefined}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-h-0 flex-1 flex-col"
    >
      {children}
    </motion.div>
  );
}

function WritingPaneBody({
  hasFeedback,
  viewMode,
  currentFeedback,
  feedbackError,
  writing,
  setWriting,
  essay,
  task,
  showSample,
  setShowSample,
  activeType,
  wordCount,
  isCompleted,
  isAnalyzing,
  testMode,
  handleRevise,
  reviseRequest,
  handleGetFeedback,
  loadingMessage,
  coachSession,
  coachTaskType,
  reportSessionId,
  toolbarHost,
}) {
  const openTask = useOpenWritingTask();
  const [showRevision, setShowRevision] = useState(false);
  useEffect(() => setShowRevision(false), [activeType, viewMode]);
  // Declared after the reset above so a "Revise" request from the report wins
  // when it switches the view to the editor in the same render.
  useEffect(() => {
    if (reviseRequest) setShowRevision(true);
  }, [reviseRequest]);

  const isReportMode = hasFeedback && viewMode === 'report';
  const isQuestionMode = hasFeedback && viewMode === 'question';
  const isRevisionMode =
    hasFeedback &&
    viewMode === 'edit' &&
    showRevision &&
    Boolean(currentFeedback && coachSession?.id && coachTaskType);
  const VIEW_TAB_ORDER = ['report', 'question', 'editor', 'revision'];

  const contentKey = isReportMode
    ? 'report'
    : isQuestionMode
      ? 'question'
      : isRevisionMode
        ? 'revision'
        : 'editor';

  const reducedMotion = Boolean(useReducedMotion());
  const [tabNav, setTabNav] = useState({ key: contentKey, dir: 0 });
  if (tabNav.key !== contentKey) {
    const prevIdx = VIEW_TAB_ORDER.indexOf(tabNav.key);
    const nextIdx = VIEW_TAB_ORDER.indexOf(contentKey);
    const dir = prevIdx >= 0 && nextIdx >= 0 ? (nextIdx > prevIdx ? 1 : -1) : 0;
    setTabNav({ key: contentKey, dir });
  }

  let content;
  if (isReportMode) {
    content = (
      <MemoizedFeedbackPanel
        feedback={currentFeedback}
        isAnalyzing={isAnalyzing}
        feedbackError={feedbackError}
        handleGetFeedback={handleGetFeedback}
        loadingMessage={loadingMessage}
        onRevise={handleRevise}
        coachSession={coachSession}
        coachTaskType={coachTaskType}
        originalHtml={currentFeedback?.originalSource || writing}
        reportSessionId={reportSessionId}
        essay={essay}
        toolbarHost={toolbarHost}
      />
    );
  } else if (isQuestionMode) {
    content = (
      <div className={COLUMN}>
        <QuestionViewPane task={task} showSample={showSample} setShowSample={setShowSample} />
      </div>
    );
  } else if (isRevisionMode) {
    content = (
      <div className={COLUMN}>
        <WritingRevisionEditor
          session={coachSession}
          taskType={coachTaskType}
          feedback={currentFeedback}
          originalHtml={currentFeedback?.originalSource || writing}
          onBack={() => setShowRevision(false)}
        />
      </div>
    );
  } else {
    content = (
      <div className={cn(hasFeedback ? COLUMN : 'flex min-h-0 flex-1 flex-col', 'gap-2')}>
        {openTask === activeType && !hasFeedback && <OpenTaskNote task={activeType} />}
        {hasFeedback && currentFeedback && coachSession?.id && coachTaskType && (
          <div className="flex justify-end px-1">
            <button
              type="button"
              onClick={() => setShowRevision(true)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[#5a63df] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4953cf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]"
            >
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> Revise with feedback
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1">
          <WritingEditor
            key={activeType}
            writing={writing}
            setWriting={setWriting}
            wordCount={wordCount}
            targetLimit={activeType === 'Task 2' ? 250 : 150}
            isCompleted={isCompleted}
            testMode={testMode}
            isAnalyzing={isAnalyzing}
            currentFeedback={currentFeedback}
            title={`${activeType} Response`}
            subtitle={`Draft your ${activeType.toLowerCase()} essay`}
            data-oid="p08gpnf"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex min-h-0 flex-1 flex-col',
        !isReportMode && 'px-3 pt-2.5 pb-5 sm:px-4 sm:pt-3 sm:pb-6'
      )}
    >
      <WritingPaneMotion
        key={contentKey}
        animated={[isReportMode, reducedMotion].every((disabled) => !disabled)}
        direction={tabNav.dir}
      >
        {content}
      </WritingPaneMotion>
    </div>
  );
}

function WritingEditorPane({
  task,
  testMode,
  hasFeedback,
  viewMode,
  setViewMode,
  showSample,
  setShowSample,
  handleRevise,
  reviseRequest,
  handleGetFeedback,
  loadingMessage,
  coachSession,
  coachTaskType,
  reportSessionId,
  toolbarHost,
}) {
  const activeType = useWritingTestStore((state) => state.activeType);
  const writing = useWritingTestStore((state) => state.drafts[activeType] || '');
  const wordCount = useWritingTestStore((state) => state.wordCount);
  const isCompleted = useTaskLocked();
  const isAnalyzing = useWritingTestStore((state) => state.isAnalyzing);
  const currentFeedback = useWritingTestStore((state) => state.currentFeedback);
  const feedbackError = useWritingTestStore((state) => state.feedbackError);
  const setDraft = useWritingTestStore((state) => state.setDraft);

  const setWriting = useCallback(
    (content) => setDraft(activeType, content),
    [activeType, setDraft]
  );
  const essay = useEssayActions({
    writing,
    setWriting,
    feedback: currentFeedback,
    // A finished test is read-only; its report offers a rewrite instead.
    onEdit: isCompleted ? null : () => setViewMode('edit'),
    question: (
      <MemoizedTaskPanel
        task={task}
        showSample={showSample}
        setShowSample={setShowSample}
        isInset={true}
      />
    ),
  });

  return (
    <div
      className={cn(
        'relative z-10 flex min-h-0 min-w-0 flex-col overflow-hidden bg-[#fcfcfc] dark:bg-[#08080a]',
        hasFeedback ? 'w-full h-full md:min-w-0' : 'w-full md:w-1/2 md:basis-1/2 md:flex-1 h-full'
      )}
      data-oid="ctlrd56"
    >
      {hasFeedback && viewMode !== 'report' && (
        <ReportReturnBar viewMode={viewMode} onChange={setViewMode} />
      )}
      <div
        className={cn(
          'flex flex-1 min-h-0 flex-col',
          hasFeedback && viewMode === 'report' ? 'overflow-hidden' : 'overflow-y-auto'
        )}
      >
        <WritingPaneBody
          hasFeedback={hasFeedback}
          viewMode={viewMode}
          currentFeedback={currentFeedback}
          feedbackError={feedbackError}
          writing={writing}
          setWriting={setWriting}
          essay={essay}
          task={task}
          showSample={showSample}
          setShowSample={setShowSample}
          activeType={activeType}
          wordCount={wordCount}
          isCompleted={isCompleted}
          isAnalyzing={isAnalyzing}
          testMode={testMode}
          handleRevise={handleRevise}
          reviseRequest={reviseRequest}
          handleGetFeedback={handleGetFeedback}
          loadingMessage={loadingMessage}
          coachSession={coachSession}
          coachTaskType={coachTaskType}
          reportSessionId={reportSessionId}
          toolbarHost={toolbarHost}
        />
      </div>
    </div>
  );
}

export default function WritingTask() {
  return (
    <React.Suspense
      fallback={<PremiumLoading message="Initializing writing module..." />}
      data-oid="1pb7_3n"
    >
      <ErrorBoundary
        title="Writing Task Error"
        fallbackMessage="Something went wrong while loading the writing task. Your progress has been auto-saved. Please try refreshing the page."
        data-oid="5c65acz"
      >
        <WritingTestProvider data-oid="pwit..v">
          <WritingTaskContent data-oid="y6l-6so" />
        </WritingTestProvider>
      </ErrorBoundary>
    </React.Suspense>
  );
}
