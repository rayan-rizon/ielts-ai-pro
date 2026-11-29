import React from 'react';
import VerdictPanel from './report/VerdictPanel';
import TopFixPanel from './report/TopFixPanel';
import AnswerLengthMap from './report/AnswerLengthMap';
import AnswersSection from './report/AnswersSection';
import PracticePlanPanel from './report/PracticePlanPanel';
import CriteriaDetailPanel from './report/CriteriaDetailPanel';
import PronunciationCard from './report/PronunciationCard';
import BetterSpeakingWords, { betterSpeakingWords } from './report/BetterSpeakingWords';

export default function SpeakingReportBody({
  report,
  evaluation,
  audio,
  canCompare,
  language,
  testId,
  sessionId,
  answers,
  schedule,
}) {
  const { marking, feedback, dateLabel, isGeneratingDetailed, deepDiveError, onRetryDeepDive } =
    evaluation;
  const {
    activeId,
    activePart,
    changePart,
    rehearsingId,
    focusAnswer,
    rehearse,
    closeRehearsal,
    saveRehearsal,
  } = answers;
  const { practice, week, toggleDay } = schedule;
  return (
    <>
      <div className="col-span-12">
        <VerdictPanel
          summary={report.summary}
          criteria={report.criteria}
          holdingBack={report.holdingBack}
          dateLabel={dateLabel}
          sessionId={sessionId}
          markedAt={marking}
          feedback={feedback}
          language={language}
        />
      </div>
      <div className="col-span-12 grid grid-cols-12 items-start gap-3">
        <div className="col-span-12 min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-1">
          <TopFixPanel
            fix={report.topFix}
            language={language}
            comparison={
              canCompare
                ? {
                    sessionId,
                    score: report.summary.overallScore,
                    language: language,
                  }
                : null
            }
            audio={audio}
            isGenerating={isGeneratingDetailed}
            onRehearse={rehearse}
            onShowAnswer={focusAnswer}
          />
        </div>

        <aside
          className="col-span-12 min-w-0 space-y-3 lg:sticky lg:top-3 lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1"
          aria-label="Speaking strengths and delivery"
        >
          <CriteriaDetailPanel
            criteria={report.summary.criteria}
            strengths={report.summary.strengths}
            pronunciationBreakdown={report.pronunciationBreakdown}
            showPronunciationDetails={false}
            language={language}
          />
          <PronunciationCard
            band={report.criteria.find((item) => item.key === 'pronunciation')?.value}
            clarity={report.delivery?.clarity}
            prosody={report.delivery?.prosody}
            breakdown={report.pronunciationBreakdown}
          />
          <AnswerLengthMap
            answers={report.answers}
            basis={report.basis}
            delivery={report.delivery}
            onSelect={focusAnswer}
            activeId={activeId}
          />
        </aside>
        <div className="col-span-12 min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-2">
          <AnswersSection
            audio={audio}
            language={language}
            answers={report.answers}
            basis={report.basis}
            parts={report.summary.parts}
            activePart={activePart}
            onPartChange={changePart}
            activeId={activeId}
            rehearsingId={rehearsingId}
            onRehearse={rehearse}
            onCloseRehearsal={closeRehearsal}
            onSaveRehearsal={saveRehearsal}
            reanswers={practice.reanswers}
            flaggedWords={report.flaggedWords}
            isGenerating={Boolean(isGeneratingDetailed)}
            deepDiveError={deepDiveError}
            onRetryDeepDive={onRetryDeepDive}
            canRequestFeedback={Boolean(onRetryDeepDive) && report.answers.length > 0}
          />
        </div>
      </div>

      <BetterSpeakingWords language={language} words={betterSpeakingWords(report.answers)} />

      <div className="col-span-12">
        <PracticePlanPanel
          drills={report.drills}
          week={week}
          days={practice.days}
          onToggleDay={toggleDay}
          sourceId={testId}
          sessionId={sessionId}
          language={language}
          answers={report.answers}
          onRehearse={rehearse}
        />
      </div>
    </>
  );
}
