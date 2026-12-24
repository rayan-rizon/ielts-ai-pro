import React from 'react';
import { createPortal } from 'react-dom';
import { useSentenceAssistant } from '@/features/testing/reading/components/ReadingTest/hooks/useSentenceAssistant';
import SentenceAssistantPopover from '@/features/testing/reading/components/SentenceAssistantPopover';
import QuestionHighlighter from '@/features/testing/shared/components/QuestionHighlighter';
import { motion, AnimatePresence } from 'framer-motion';
import { Inbox, Headphones, ChevronLeft, ChevronRight } from 'lucide-react';
import { TILE } from '@/features/dashboard/components/primitives';
import { cn } from '@/lib/utils';
import ResizeHandle from '@/components/ui/resize-handle';
import { useListeningEvidenceReplay } from '../hooks/useListeningEvidenceReplay';
import ListeningTrapBar from './traps/ListeningTrapBar';
import TranscriptPanel from './TranscriptPanel';
import AudioPlayer from './AudioPlayer';
import ListeningPartTabs from './ListeningPartTabs';
import QuestionGroupCard from './QuestionGroupCard';
import { useListeningTestStore } from '../../../store/useListeningTestStore';

function initializePracticeAudio(duration, { dispatch, ACTIONS, audioPlayerRef, isFinished }) {
  const state = useListeningTestStore.getState();
  if (state.timeRemaining !== 0 || state.isFinished) return;
  if (!Number.isFinite(duration) || duration <= 0) return;
  dispatch({ type: ACTIONS.SET_TIME, payload: Math.ceil(duration) + 60 });
  if (!isFinished) audioPlayerRef.current?.play();
}

/** A phone shows one pane at a time; side by side, neither pane may get too narrow to read. */
function transcriptWidth(isMobile, percent) {
  if (isMobile) return percent === 100 ? '100%' : '0%';
  return `clamp(280px, ${percent}%, calc(100% - 360px))`;
}

/** Closes the transcript on a phone, where it covers the questions. */
function BackToQuestions({ label, onBack }) {
  return (
    <div className="shrink-0 border-b border-[#e4e2f0] bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#141319]">
      <button
        type="button"
        onClick={onBack}
        className={cn(
          TILE,
          'flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors hover:border-[#5a63df]/35 active:scale-[0.99]'
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#5a63df] dark:text-[#adb3ff]">
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Back to questions</span>
        </span>
        <span
          className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        >
          {label}
        </span>
      </button>
    </div>
  );
}

export default function ListeningTestMainContent({
  layout,
  nav,
  audioPlayerRef,
  activePart,
  answers,
  handleAnswerChange,
  handleMultiSelectChange,
  toggleFlag,
  flaggedQuestions,
  isFinished,
  correctAnswersMap,
  dispatch,
  ACTIONS,
  testMode = 'practice',
  highlightSessionId,
  isAwaitingStart = false,
  examReview = false,
  onExamAudioEnded,
}) {
  const isExamMode = testMode === 'exam';
  const onPracticeAudioDuration = (duration) => {
    if (isExamMode || isAwaitingStart) return;
    initializePracticeAudio(duration, { dispatch, ACTIONS, audioPlayerRef, isFinished });
  };
  const questionAssistant = useSentenceAssistant({
    sessionId: highlightSessionId,
    passageIndex: activePart,
    enabled: testMode === 'practice' && Boolean(highlightSessionId) && !isAwaitingStart,
  });
  const {
    leftPanelWidth,
    setLeftPanelWidth,
    setIsResizing,
    isMobile,
    containerRef,
    scrollContainerRef,
    handleResizeKeyDown,
  } = layout;

  const { displaySections, currentSection, sectionQuestions, questionGroups, stats } = nav;
  const { replay, onEvidenceReplay, onPlayCapture } = useListeningEvidenceReplay({
    audioUrl: currentSection.audio_url,
    isMobile,
    setLeftPanelWidth,
    isFinished,
  });

  return (
    <div
      className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden relative"
      data-oid="m0_71d5"
      onPlayCapture={onPlayCapture}
    >
      <div
        className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden w-full relative z-10"
        ref={containerRef}
        data-oid="9o3tmui"
      >
        {/* Left Panel: Transcript. Off screen on a phone, so out of reach there too. */}
        <div
          inert={isMobile && leftPanelWidth === 0}
          className={cn(
            'shrink-0 bg-white dark:bg-[#08080a] border-r border-slate-200 dark:border-white/[0.07] flex flex-col h-full overflow-hidden transition-[width,transform] duration-300 ease-in-out absolute md:relative z-30 md:z-auto',
            isMobile && leftPanelWidth === 0 && '-translate-x-full',
            isMobile && leftPanelWidth === 100 && 'w-full translate-x-0'
          )}
          style={{ width: transcriptWidth(isMobile, leftPanelWidth) }}
          data-oid="uhj7xa:"
        >
          {isMobile && (
            <BackToQuestions
              label={isExamMode && !isFinished ? 'Audio' : 'Transcript'}
              onBack={() => setLeftPanelWidth(0)}
            />
          )}

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <TranscriptPanel
              audioPlayerRef={audioPlayerRef}
              currentSection={currentSection}
              sectionQuestions={sectionQuestions}
              isMobile={isMobile}
              examMode={isExamMode}
              isAwaitingStart={isAwaitingStart}
              examReview={examReview}
              isFinished={isFinished}
              correctAnswersMap={correctAnswersMap}
              onAudioEnded={onExamAudioEnded}
              evidenceReplay={replay}
              onEvidenceReplay={onEvidenceReplay}
              onAudioDurationChange={onPracticeAudioDuration}
              data-oid="dyitrvd"
            />
          </div>
        </div>

        {!isMobile && (
          <ResizeHandle
            onMouseDown={() => setIsResizing(true)}
            onKeyDown={handleResizeKeyDown}
            aria-valuenow={leftPanelWidth}
            aria-valuemin={20}
            aria-valuemax={70}
            data-oid="p2_2k:w"
          />
        )}

        {/* Right Panel: Questions */}
        <div
          className={cn(
            'flex-1 flex flex-col min-w-0 min-h-0 bg-[#f8f8fb] dark:bg-[#08080a] relative overflow-hidden transition-all duration-300',
            isMobile && leftPanelWidth === 100 && 'hidden'
          )}
          data-oid="1vkp36."
        >
          {isMobile && (
            <div className="md:hidden border-b border-[#e4e2f0] bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#141319]">
              <button
                type="button"
                onClick={() => setLeftPanelWidth(100)}
                className={cn(
                  TILE,
                  'flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors hover:border-[#5a63df]/35 active:scale-[0.99]'
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#5a63df]/10 text-[#5a63df] dark:bg-[#8f97ff]/15 dark:text-[#adb3ff]">
                    <Headphones className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                    {isExamMode && !isFinished ? 'Audio Player' : 'Transcript & Audio'}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#5a63df] dark:text-[#adb3ff]">
                  Open <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          )}

          {/* Right Panel Header & Tabs */}
          <ListeningPartTabs
            displaySections={displaySections}
            activePart={activePart}
            stats={stats}
            dispatch={dispatch}
            ACTIONS={ACTIONS}
            locked={isExamMode && !examReview && !isFinished}
          />

          {/* Questions Scroll Area */}
          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto min-h-0 px-3 py-3 md:p-4 custom-scrollbar"
            data-oid="ei0mpxi"
          >
            <QuestionHighlighter
              scope={`listening:${highlightSessionId}:${testMode}:${activePart}`}
              mode={testMode}
              assistantEnabled={
                testMode === 'practice' &&
                Boolean(highlightSessionId) &&
                questionAssistant.status?.enabled !== false
              }
              onAssistantAction={(action, selection) =>
                questionAssistant.request(action, selection, selection.position)
              }
            >
              <div className="max-w-4xl mx-auto pb-8" data-oid="mazna.x">
                <ListeningTrapBar className="mb-3" />
                <AnimatePresence mode="wait" data-oid="6t5jc9d">
                  <motion.div
                    key={activePart}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    data-oid="dtbr3a4"
                  >
                    {sectionQuestions.length > 0 ? (
                      questionGroups.map((group, gIdx) => (
                        <QuestionGroupCard
                          key={gIdx}
                          group={group}
                          answers={answers}
                          handleAnswerChange={handleAnswerChange}
                          handleMultiSelectChange={handleMultiSelectChange}
                          toggleFlag={toggleFlag}
                          flaggedQuestions={flaggedQuestions}
                          isFinished={isFinished}
                          correctAnswersMap={correctAnswersMap}
                        />
                      ))
                    ) : (
                      <div
                        className="flex flex-col items-center justify-center h-full py-20 opacity-50"
                        data-oid="pfsl8gz"
                      >
                        <Inbox className="w-16 h-16 text-slate-300 mb-4" data-oid="w5rdlsj" />
                        <p className="font-semibold text-slate-400" data-oid="3em_akk">
                          No questions for this section
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </QuestionHighlighter>
            {isMobile && <div className="h-28 shrink-0" />}
          </div>
        </div>

        {/* Floating Mobile Audio Player (kept mounted across Questions & Transcript so playback never interrupts) */}
        {isMobile && currentSection.audio_url && (
          <div className="absolute bottom-0 left-0 right-0 z-40 bg-linear-to-t/srgb from-background/95 via-background/90 to-transparent p-2 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-8">
            <AudioPlayer
              ref={audioPlayerRef}
              src={currentSection.audio_url}
              onDurationChange={onPracticeAudioDuration}
              onTimeUpdate={(t) => dispatch({ type: ACTIONS.UPDATE_AUDIO_TIME, payload: t })}
              examMode={isExamMode && !isFinished}
              isAwaitingStart={isAwaitingStart}
              examReview={examReview}
              onEnded={onExamAudioEnded}
              data-oid="floating-mob-audio"
            />
          </div>
        )}
      </div>
      {createPortal(
        <SentenceAssistantPopover
          assistant={questionAssistant.assistant}
          status={questionAssistant.status}
          language={questionAssistant.language}
          isMobile={isMobile}
          onLanguageChange={(language) => {
            questionAssistant.setLanguage(language);
            if (questionAssistant.assistant?.action === 'translate') {
              questionAssistant.request(
                'translate',
                questionAssistant.assistant.selection,
                questionAssistant.assistant.position,
                language
              );
            }
          }}
          onActionChange={questionAssistant.changeAction}
          onClose={questionAssistant.close}
        />,
        document.body
      )}
    </div>
  );
}
