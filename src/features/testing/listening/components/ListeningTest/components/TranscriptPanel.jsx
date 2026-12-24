import React, { useRef } from 'react';
import { FileText, AlertCircle, ChevronDown, Eye, EyeOff } from 'lucide-react';
import AudioPlayer from './AudioPlayer';
import SyncedTranscript from './SyncedTranscript';
import ListeningTrapPanel from './traps/ListeningTrapPanel';
import { MICRO, PANEL, TITLE } from '@/features/dashboard/components/primitives.jsx';
import {
  useListeningTestDispatch,
  useListeningTestState,
  useListeningAudioTime,
} from '../context/ListeningTestContext';

function getSectionAnswers(sectionQuestions, correctAnswersMap) {
  const questionNumbers = new Set();
  sectionQuestions.forEach((question) => {
    const start = Number(question._displayStartNumber || question.question_number || 0);
    const end = Number(question._displayEndNumber || start);
    for (let number = start; number <= end; number++) questionNumbers.add(number);
  });

  return Object.fromEntries(
    Object.entries(correctAnswersMap).filter(([, answer]) =>
      questionNumbers.has(Number.parseInt(answer?.questionNumber, 10))
    )
  );
}

function getSourceHighlights(section) {
  return Array.isArray(section.transcript_highlights) ? section.transcript_highlights : [];
}

function getReplayCaption({ number, trapPhrase }) {
  const clue = trapPhrase ? 'underlined trap, green answer cue' : 'green answer cue';
  return `Question ${number} · ${clue}`;
}

function AnswersToggle({ shown, onToggle }) {
  const Icon = shown ? Eye : EyeOff;
  const label = `${shown ? 'Hide' : 'Reveal'} answer evidence in the audioscript`;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 @[20rem]:px-2.5 text-[11px] font-bold transition-colors duration-200 shadow-2xs ${
        shown
          ? 'border-[rgb(var(--signal-ok)/0.35)] bg-[rgb(var(--signal-ok)/0.14)] text-[rgb(var(--signal-ok))]'
          : 'border-[#e4e2f0] bg-white text-slate-500 hover:bg-slate-50 dark:border-white/10 dark:bg-white/6 dark:text-slate-300 dark:hover:bg-white/10'
      }`}
      data-oid="toggle-answers"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="hidden @[20rem]:inline">Answers</span>
    </button>
  );
}

const TranscriptPanel = ({
  audioPlayerRef,
  currentSection,
  sectionQuestions = [],
  onAudioDurationChange,
  isMobile,
  examMode = false,
  isAwaitingStart = false,
  examReview = false,
  isFinished = false,
  correctAnswersMap = {},
  onAudioEnded,
  evidenceReplay,
  onEvidenceReplay,
}) => {
  const transcriptScrollRef = useRef(null);
  const { showTranscript } = useListeningTestState();
  // Answer evidence stays hidden until the learner asks for it, so the audioscript
  // can be read cold first.
  const [showAnswers, setShowAnswers] = React.useState(false);
  // Use the dedicated audio-time hook (audioCurrentTime is intentionally excluded
  // from useListeningTestState to prevent render loops on every timeupdate).
  const audioCurrentTime = useListeningAudioTime();

  const { dispatch, setAudioTimeRef, ACTIONS } = useListeningTestDispatch();
  const canShowAudioscript = !examMode || isFinished;
  const sourceHighlights = getSourceHighlights(currentSection);
  const sectionCorrectAnswersMap = React.useMemo(
    () => getSectionAnswers(sectionQuestions, correctAnswersMap),
    [correctAnswersMap, sectionQuestions]
  );
  const hasAnswerEvidence =
    sourceHighlights.length > 0 || Object.keys(sectionCorrectAnswersMap).length > 0;
  const canRevealAnswers = isFinished || (!examMode && hasAnswerEvidence);
  const shouldShowAnswerHighlights = canRevealAnswers && showAnswers;

  return (
    <div
      className="p-3 sm:p-4 space-y-3 sm:space-y-4 h-full flex flex-col min-h-0 overflow-hidden"
      data-oid="ik.uju7"
    >
      {/* Audio Player */}
      {!isMobile && (
        <div className="shrink-0" data-oid="_f54sj7">
          {currentSection.audio_url ? (
            <AudioPlayer
              ref={audioPlayerRef}
              src={currentSection.audio_url}
              onDurationChange={onAudioDurationChange}
              onTimeUpdate={setAudioTimeRef}
              examMode={examMode && !isFinished}
              isAwaitingStart={isAwaitingStart}
              examReview={examReview}
              onEnded={onAudioEnded}
              data-oid="83knhtk"
            />
          ) : (
            <div
              className="p-3 sm:p-4 bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 rounded-xl text-amber-800 dark:text-amber-300 text-sm flex items-center justify-center gap-2 font-medium"
              data-oid="_40_9xl"
            >
              <AlertCircle className="w-4 h-4" data-oid="afvzdlg" /> No audio for this part
            </div>
          )}
        </div>
      )}

      <ListeningTrapPanel audioPlayerRef={audioPlayerRef} onEvidenceReplay={onEvidenceReplay} />

      {/* Synchronized Transcript Section - Integrated Panel */}
      {canShowAudioscript ? (
        <div
          className={`${PANEL} @container flex min-h-0 flex-1 flex-col overflow-hidden`}
          data-oid="qpvv9b:"
        >
          {/* Header */}
          <div
            className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2 px-3 py-2.5 border-b border-[#e4e2f0] dark:border-white/[0.07] bg-[#f4f3fb]/60 dark:bg-white/4 shrink-0"
            data-oid="u.w7c68"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2" data-oid="35buee3">
              <div
                className="hidden @[17rem]:flex shrink-0 p-1.5 rounded-lg bg-[#5a63df]/10 border border-[#5a63df]/20 dark:border-[#5a63df]/25"
                data-oid="xxf0fo6"
              >
                <FileText
                  className="w-4 h-4 text-[#5a63df] dark:text-[#a9afff]"
                  data-oid="z6f5zjp"
                />
              </div>
              <div className="min-w-0" data-oid="u_ye_06">
                <h3 className={`${TITLE} truncate`} data-oid="6.0lfsc">
                  Audioscript
                </h3>
                <p
                  className={`${MICRO} mt-0.5 normal-case tracking-normal text-slate-500 dark:text-slate-400 [overflow-wrap:break-word]`}
                  data-oid="3:e_l1s"
                >
                  {evidenceReplay
                    ? getReplayCaption(evidenceReplay)
                    : !canRevealAnswers
                      ? 'Click sentences to jump to audio'
                      : shouldShowAnswerHighlights
                        ? sourceHighlights.length
                          ? 'Official answer evidence is highlighted in green'
                          : 'Correct answer phrases are highlighted in green'
                        : 'Answer evidence is hidden — reveal it when you are ready'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5" data-oid="transcript-actions">
              {canRevealAnswers && showTranscript && (
                <AnswersToggle
                  shown={shouldShowAnswerHighlights}
                  onToggle={() => setShowAnswers((value) => !value)}
                />
              )}

              <button
                type="button"
                onClick={() => dispatch({ type: ACTIONS.TOGGLE_TRANSCRIPT })}
                aria-expanded={showTranscript}
                title={showTranscript ? 'Collapse the audioscript' : 'Expand the audioscript'}
                className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#e4e2f0] bg-white px-2.5 text-[11px] font-bold text-[#5a63df] shadow-2xs transition-all duration-200 hover:bg-slate-50 dark:border-white/10 dark:bg-white/6 dark:text-[#a9afff] dark:hover:bg-white/10"
                data-oid="wvgykuk"
              >
                <span>{showTranscript ? 'Hide' : 'Show'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    showTranscript ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {showTranscript && (
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden" data-oid="r:.vey5">
              <div
                className={`flex-1 overflow-y-auto custom-scrollbar p-2.5 sm:p-3 space-y-2.5 ${isMobile ? 'pb-28' : ''}`}
                data-oid="e.ho-eb"
                ref={transcriptScrollRef}
              >
                {currentSection.title && (
                  <h2
                    className="px-2 pt-1 pb-2.5 text-center text-base sm:text-lg font-black leading-snug tracking-tight text-slate-900 dark:text-slate-100 border-b border-[#e4e2f0] dark:border-white/[0.07]"
                    data-oid="trans-headline"
                  >
                    {currentSection.title}
                  </h2>
                )}
                {currentSection.srt_content || currentSection.transcript ? (
                  <SyncedTranscript
                    srtContent={currentSection.srt_content || ''}
                    plainTranscript={currentSection.transcript || ''}
                    currentTime={audioCurrentTime}
                    scrollBoxRef={transcriptScrollRef}
                    evidenceReplay={evidenceReplay}
                    correctAnswersMap={sectionCorrectAnswersMap}
                    sourceHighlights={sourceHighlights}
                    showAnswerHighlights={shouldShowAnswerHighlights}
                    onSegmentClick={(time) => {
                      if (audioPlayerRef.current) {
                        audioPlayerRef.current.seek(time);
                        audioPlayerRef.current.play();
                      }
                    }}
                    data-oid="tr-83sc"
                  />
                ) : (
                  <div
                    className="flex flex-col items-center justify-center h-40 text-center p-6"
                    data-oid="-_fjv0o"
                  >
                    <div
                      className="p-2.5 rounded-full bg-[#f4f3fb] dark:bg-white/6 mb-2"
                      data-oid="qrhww.y"
                    >
                      <AlertCircle className="w-5 h-5 text-slate-400" data-oid="e2sncoc" />
                    </div>
                    <p className="italic text-slate-500 text-xs max-w-[200px]" data-oid="m7--yya">
                      Transcript hidden for realistic practice.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : examReview ? (
        <div className="grid flex-1 place-items-center rounded-xl border border-[#5a63df]/20 bg-[#5a63df]/6 p-5 text-center dark:border-[#5a63df]/25 dark:bg-[#5a63df]/10">
          <div>
            <p className="font-black text-slate-800 dark:text-[#a9afff]">Final review</p>
            <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
              Audio is complete. Review your answers before automatic submission.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid flex-1 place-items-center rounded-xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-white/10 dark:bg-white/5">
          <p className="text-xs font-semibold text-slate-500">
            Audioscripts are unavailable in Exam Mode.
          </p>
        </div>
      )}
    </div>
  );
};

export default TranscriptPanel;
