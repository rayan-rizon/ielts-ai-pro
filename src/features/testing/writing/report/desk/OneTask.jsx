import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AvaCard, WordSwaps } from '@/features/testing/report-desk/components/DeskTail';
import { DeskHero } from '@/features/testing/report-desk/components/DeskHero';
import { SectionBar } from '@/features/testing/report-desk/components/SectionBar';
import { ENGLISH, Seen, SectionHead } from '@/features/testing/report-desk/components/deskUi';
import {
  bandInReach,
  bandText,
  buildScoreRows,
  idsToRaise,
} from '@/features/testing/report-desk/deskModel';
import { revealIfStacked, scrollToNode } from '@/features/testing/report-desk/deskHooks';
import { WordUse } from './WordUse';
import { drillsFor } from '../drillsFor';
import { bandReason } from '../reportViewModel';
import { reportDate } from '../resultFacts';
import { useFixedItems } from '../useFixedItems';
import { EssaySheet } from './EssaySheet';
import { MarkKey, SectionButtons } from './MarkedSections';
import { ParagraphPanel } from './ParagraphPanel';
import { WritingFacts } from './WritingFacts';
import { ChartCheck, WritingFixes } from './WritingFixes';
import { OtherFixes, WorkedWell, WritingPractice } from './WritingTail';
import { useDraftFix } from './useDraftFix';
import {
  buildSheet,
  markersPick,
  openingParagraph,
  priorityCards,
  wordsToUse,
  writingScoreRows,
} from './writingDeskModel';

/** The open paragraph, and bringing it on screen when it is chosen from elsewhere. */
function useOpenParagraph(paragraphs, start, narrow) {
  const desk = useRef(null);
  const [current, setCurrent] = useState(() => start ?? openingParagraph(paragraphs));
  // Its fixes open right below it on narrow screens, so there it goes to the top.
  const show = (index) =>
    scrollToNode(
      desk.current?.querySelector(`[data-paragraph="${index}"]`),
      narrow ? 'start' : 'center'
    );
  useEffect(() => {
    if (start !== undefined) show(start);
    // Only for the paragraph this report was opened at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const open = (index) => {
    setCurrent(index);
    // After the fixes of the last one have closed, which moves the page.
    if (narrow) requestAnimationFrame(() => show(index));
    else show(index);
  };
  const choose = (index) => {
    if (narrow) return open(index);
    setCurrent(index);
    return revealIfStacked(desk.current?.lastElementChild);
  };
  return { desk, current, choose, open };
}

/** The saved question, when the page has no question card of its own to show. */
const Prompt = ({ text }) => (
  <p className="rd-prompt" {...ENGLISH}>
    {text}
  </p>
);

/** Every part of the essay with its mistakes counted. */
function PartsCard({ t, paragraphs, paragraph }) {
  if (!paragraphs.length) return null;
  return (
    <Seen className="rd-card" aria-labelledby="desk-sections">
      <div className="rd-hd">
        <SectionHead id="desk-sections" title={t('sectionsTitle')} sub={t('sectionsSub')} />
        <MarkKey t={t} />
      </div>
      <SectionButtons
        t={t}
        paragraphs={paragraphs}
        current={paragraph.current}
        onChoose={paragraph.open}
      />
    </Seen>
  );
}

/** Where this task stands on the way to the target, and the scores to raise. */
function TaskHero({ t, feedback, content, previous, target }) {
  const baseRows = writingScoreRows(content.criteria);
  const raise = idsToRaise(baseRows, markersPick(content.criteria, content.nextStep));
  const reach = bandInReach(baseRows, raise, Number(feedback.overallBand));
  return (
    <DeskHero
      t={t}
      score={Number(feedback.overallBand)}
      previous={previous}
      target={target}
      rows={buildScoreRows(baseRows, { target, raise, reach })}
      raise={raise}
      reach={reach}
      overallLabel={t('taskBand', { task: t(content.taskType === 'Task 1' ? 'task1' : 'task2') })}
      dateLabel={reportDate(feedback.generatedAt, t.language)}
    />
  );
}

/** The essay and the open paragraph's fixes: side by side, or one under the other. */
function EssayDesk({ t, feedback, content, sheet, paragraph, narrow, question, panel }) {
  const entry = sheet.paragraphs.find((item) => item.index === paragraph.current);
  if (!entry) return null;
  const fixes = <ParagraphPanel t={t} entry={entry} content={content} {...panel} />;
  return (
    <div className="rd-edesk" ref={paragraph.desk}>
      <EssaySheet
        t={t}
        sheet={sheet}
        question={question ?? <Prompt text={feedback.taskPrompt} />}
        current={paragraph.current}
        onChoose={paragraph.choose}
        detail={narrow ? fixes : null}
      />
      <div className="rd-sidec">
        {!narrow && fixes}
        <WordUse t={t} content={content} feedback={feedback} />
      </div>
    </div>
  );
}

function WordsAndPraise({ t, feedback, shown, strengths }) {
  const words = wordsToUse(feedback.vocabularyEnhancements);
  return (
    <div className={words.length ? 'rd-row rd-half' : 'rd-row'}>
      <WordSwaps t={t} source="Writing" headingId="desk-words" words={words} />
      <WorkedWell
        t={t}
        band={bandText(feedback.overallBand)}
        strengths={strengths}
        summary={bandReason(feedback, shown)}
      />
    </div>
  );
}

/** One task's report. On narrow screens the parts come right before the essay they open. */
export function OneTask({
  t,
  feedback,
  shown,
  content,
  attempt,
  bothMarked,
  start,
  models,
  archived,
  sessionId,
  coachSession,
  onRevise,
  essay,
  narrow = false,
}) {
  const { userProfile } = useAuth();
  const target = userProfile?.target_band_score;
  const sheet = useMemo(() => buildSheet(content), [content]);
  const paragraph = useOpenParagraph(sheet.paragraphs, start, narrow);
  const reportKey = feedback.sourceFingerprint || feedback.generatedAt;
  const fixed = useFixedItems(reportKey);
  const useFix = useDraftFix({ onRevise, onApplyCorrection: essay.onApplyCorrection, fixed });
  const { taskType } = content;
  const parts = <PartsCard t={t} paragraphs={sheet.paragraphs} paragraph={paragraph} />;
  return (
    <>
      <TaskHero
        t={t}
        feedback={feedback}
        content={content}
        previous={attempt.previous?.band}
        target={target}
      />
      {narrow && <SectionBar t={t} />}
      <WritingFacts
        t={t}
        feedback={feedback}
        content={content}
        sheet={sheet}
        seconds={attempt.seconds}
        bothMarked={bothMarked}
      />
      {!narrow && parts}
      <WritingFixes
        t={t}
        cards={priorityCards(content, sheet, target)}
        feedback={feedback}
        taskType={taskType}
        onShow={paragraph.open}
      />
      <ChartCheck t={t} check={content.chartCheck} />
      {narrow && parts}
      <EssayDesk
        t={t}
        feedback={feedback}
        content={content}
        sheet={sheet}
        paragraph={paragraph}
        narrow={narrow}
        question={essay.question}
        panel={{
          fixed,
          onUse: useFix,
          onRevise,
          stronger: { models, archived, target, overallBand: feedback.overallBand },
        }}
      />
      <OtherFixes t={t} fixes={sheet.unplaced} fixed={fixed} />
      <WordsAndPraise t={t} feedback={feedback} shown={shown} strengths={content.strengths} />
      <WritingPractice
        t={t}
        drills={drillsFor(content, feedback, onRevise)}
        sessionId={sessionId}
        taskType={taskType}
        reportKey={reportKey}
        markedAt={feedback.generatedAt}
        onRevise={onRevise}
        onOpen={paragraph.open}
      />
      {coachSession?.id && (
        <AvaCard
          t={t}
          skill="Writing"
          sessionId={coachSession.id}
          draft="Explain my Writing feedback and the one change that would raise my band most."
        />
      )}
    </>
  );
}
