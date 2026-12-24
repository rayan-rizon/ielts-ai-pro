import '@/features/testing/report-desk/reportDesk.css';
import React, { useMemo, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { reportDate } from '@/features/testing/writing/report/resultFacts';
import { reportFontFamily, useReportFonts } from '@/features/testing/writing/report/useReportFonts';
import { deskT } from '@/features/testing/report-desk/deskStrings';
import { bandInReach, buildScoreRows, idsToRaise } from '@/features/testing/report-desk/deskModel';
import { DeskHero } from '@/features/testing/report-desk/components/DeskHero';
import { AvaCard } from '@/features/testing/report-desk/components/DeskTail';
import { SectionBar } from '@/features/testing/report-desk/components/SectionBar';
import { Seen, SectionHead } from '@/features/testing/report-desk/components/deskUi';
import { revealIfStacked, scrollToNode, useNarrow } from '@/features/testing/report-desk/deskHooks';
import { usePreviousSpeakingBand } from '../../hooks/usePreviousSpeakingBand';
import {
  ANSWER_FILTERS,
  answerView,
  buildFixes,
  buildParts,
  openingAnswer,
  speakingScoreRows,
} from '../../utils/speakingDeskModel';
import { buildSoundPractice, practiceSounds } from '../../utils/pronunciationPractice';
import { betterSpeakingWords, spokenWordChoices } from '../../utils/spokenWordChoices';
import { AnswerList, QuestionStrip } from './AnswerList';
import { BetterAnswer } from './BetterAnswer';
import { BetterWords } from './BetterWords';
import { Conversation } from './Conversation';
import { PartCards } from './PartCards';
import { SpeakingFacts } from './SpeakingFacts';
import { SpeakingFixes } from './SpeakingFixes';
import { SoundPractice } from './SoundPractice';
import { ExaminerNotes, PracticeWeek } from './SpeakingTail';

function useDeskContent(report) {
  return useMemo(() => {
    const views = report.answers.map((answer) => answerView(answer, report.basis));
    const parts = buildParts(report, views);
    const breakdown = report.pronunciationBreakdown;
    const swaps = betterSpeakingWords(report.answers);
    return {
      views,
      parts,
      sounds: buildSoundPractice(breakdown, report.delivery?.sampleCount ?? 0),
      fixes: buildFixes(report, views, practiceSounds(breakdown)),
      swaps,
      choices: spokenWordChoices(report.answers, swaps),
      opening: openingAnswer(report, views, parts),
    };
  }, [report]);
}

/** Which answer is open, and moving to the next one the filter lets through. */
function useAnswerChoice(content, answers, narrow) {
  const [picked, setFilter] = useState('all');
  // Narrow reports show every question of a part, so nothing there may be filtered out.
  const filter = narrow ? 'all' : picked;
  const current = content.views.find((view) => view.id === answers.activeId) ?? content.opening;
  const shown = content.views.filter(ANSWER_FILTERS[filter]);
  const at = shown.findIndex((view) => view.id === current?.id);
  const choose = (answer) => answers.show(answer);
  const step = (offset) => {
    const next = shown[at + offset];
    return at >= 0 && next ? () => choose(next) : undefined;
  };
  const changeFilter = (id) => {
    setFilter(id);
    const kept = content.views.filter(ANSWER_FILTERS[id]);
    if (kept.length && !kept.some((view) => view.id === current?.id)) choose(kept[0]);
  };
  return {
    filter,
    changeFilter,
    current,
    choose,
    steps: { back: step(-1), forward: step(1) },
    choosePart: (number) => choose(content.parts.find((part) => part.number === number).answers[0]),
  };
}

/** Said once, for tests kept without what was spoken, so nothing seems to have gone missing. */
const NoAnswers = ({ t }) => (
  <section className="rd-card" aria-labelledby="desk-answers">
    <h2 className="rd-h2" id="desk-answers">
      {t('answersTitle')}
    </h2>
    <p className="rd-lead">{t('noAnswersTest')}</p>
  </section>
);

function AnswersDesk({
  t,
  report,
  content,
  choice,
  answers,
  audio,
  practice,
  comparison,
  deepDive,
  narrow,
}) {
  const { current } = choice;
  const desk = useRef(null);
  if (!current) return <NoAnswers t={t} />;
  const thenReveal = (choose) => (value) => {
    choose(value);
    if (!narrow) revealIfStacked(desk.current?.children[1]);
  };
  return (
    <Seen className="rd-card" aria-labelledby="desk-answers">
      <SectionHead id="desk-answers" title={t('answersTitle')} sub={t('answersSub')} />
      <PartCards
        t={t}
        parts={content.parts}
        activePart={current.part}
        onChoose={thenReveal(choice.choosePart)}
      />
      {narrow && (
        <QuestionStrip
          t={t}
          answers={content.parts.find((part) => part.number === current.part)?.answers ?? []}
          currentId={current.id}
          basis={report.basis}
          onChoose={choice.choose}
        />
      )}
      <div className="rd-desk3" ref={desk}>
        {!narrow && (
          <AnswerList
            t={t}
            parts={content.parts}
            currentId={current.id}
            basis={report.basis}
            filter={choice.filter}
            onFilter={choice.changeFilter}
            onChoose={thenReveal(choice.choose)}
          />
        )}
        <Conversation
          t={t}
          answer={current}
          basis={report.basis}
          audio={audio}
          flagged={report.flaggedWords[current.part] ?? []}
          onStep={choice.steps}
          rehearsing={answers.rehearsingId === current.id}
          saved={practice.reanswers[current.id]}
          onTry={answers.rehearse}
          onCloseTry={answers.closeRehearsal}
          onSaveTry={answers.saveRehearsal}
        />
        <BetterAnswer t={t} answer={current} comparison={comparison} deepDive={deepDive} />
      </div>
    </Seen>
  );
}

/** The width under which `reportDesk.css` puts everything in one column. */
const ONE_COLUMN = 700;
const SOUNDS = 'desk-sounds';
const WORDS = 'desk-words';

/** The four scores, which to raise first, and which open a section below. */
function deskScores(t, { report, content, target }) {
  const hasAnswers = content.views.length > 0;
  const baseRows = speakingScoreRows(report.criteria, t, {
    fluency: hasAnswers,
    grammar: hasAnswers,
    lexical: true,
    pronunciation: true,
  });
  const raise = idsToRaise(baseRows);
  const reach = bandInReach(baseRows, raise, report.summary.overallScore);
  return { raise, reach, rows: buildScoreRows(baseRows, { target, raise, reach }) };
}

const SCORE_SECTIONS = { pronunciation: SOUNDS, lexical: WORDS };

/** Moves the page to what a score or a fix is about. */
function useJumps(root, content, choice, answers) {
  const goTo = (id) => scrollToNode(root.current?.querySelector(`#${id}`)?.closest('section'));
  const openScore = (id) => {
    if (SCORE_SECTIONS[id]) return goTo(SCORE_SECTIONS[id]);
    choice.changeFilter(id === 'grammar' ? 'fixes' : 'short');
    return goTo('desk-answers');
  };
  const showFix = (fix) => (fix.answer ? answers.focusAnswer(fix.answer.id) : goTo(SOUNDS));
  const openFixes = () => goTo(content.fixes.length ? 'desk-fixes' : 'desk-answers');
  return { openScore, showFix, openFixes };
}

/** A score read from the transcript alone is called what it is. */
const estimateLabels = (t, { isTranscriptEstimate }) =>
  isTranscriptEstimate ? { tag: t('estimate'), note: t('estimateNote') } : {};

const deepDiveState = (report, evaluation) => ({
  making: Boolean(evaluation.isGeneratingDetailed),
  failed: Boolean(evaluation.deepDiveError),
  anyFeedback: report.answers.some((answer) => answer.feedback),
  onAsk: evaluation.onRetryDeepDive,
});

/** With no answers saved there were no words to look at, so only the praise is left. */
function WordsAndPraise({ t, content, summary, rows }) {
  const heard = content.views.length > 0;
  return (
    <div className={heard ? 'rd-row rd-half' : 'rd-row'}>
      {heard && <BetterWords t={t} content={content} headingId={WORDS} />}
      <ExaminerNotes t={t} summary={summary} rows={rows} />
    </div>
  );
}

/** The Speaking report, on every screen size. */
export function SpeakingDesk({
  report,
  evaluation,
  audio,
  canCompare,
  language,
  sessionId,
  answers,
  schedule,
}) {
  const t = deskT(language);
  useReportFonts(language);
  const root = useRef(null);
  const { userProfile } = useAuth();
  const { summary, delivery } = report;
  const target = userProfile?.target_band_score;
  const previous = usePreviousSpeakingBand(userProfile?.id, sessionId, evaluation.marking);
  const content = useDeskContent(report);
  const narrow = useNarrow(root, ONE_COLUMN);
  const choice = useAnswerChoice(content, answers, narrow);

  const { raise, reach, rows } = deskScores(t, { report, content, target });
  const { openScore, showFix, openFixes } = useJumps(root, content, choice, answers);
  return (
    <div
      className="rdesk rd-padded col-span-12"
      style={{ fontFamily: reportFontFamily(language) }}
      ref={root}
    >
      <DeskHero
        t={t}
        score={summary.overallScore}
        previous={previous}
        target={target}
        rows={rows}
        raise={raise}
        reach={reach}
        overallLabel={t('bandLabel')}
        {...estimateLabels(t, summary)}
        dateLabel={reportDate(evaluation.takenAt, language)}
        onPick={openScore}
        onOverall={openFixes}
      />
      {narrow && <SectionBar t={t} />}
      {delivery?.answerCount > 0 && <SpeakingFacts t={t} delivery={delivery} />}
      <SpeakingFixes t={t} fixes={content.fixes} basis={report.basis} onShow={showFix} />
      <AnswersDesk
        t={t}
        report={report}
        content={content}
        choice={choice}
        answers={answers}
        audio={audio}
        practice={schedule.practice}
        comparison={{ sessionId, language, score: summary.overallScore, canCompare }}
        deepDive={deepDiveState(report, evaluation)}
        narrow={narrow}
      />
      <SoundPractice t={t} practice={content.sounds} headingId={SOUNDS} />
      <WordsAndPraise t={t} content={content} summary={summary} rows={rows} />
      <PracticeWeek
        t={t}
        drills={report.drills}
        answers={report.answers}
        schedule={schedule}
        sessionId={sessionId}
        onRehearse={answers.rehearse}
      />
      <AvaCard
        t={t}
        skill="Speaking"
        sessionId={sessionId}
        draft="Which Speaking criterion should I work on first, and how?"
      />
      <p className="rd-small">{t('disclaimer')}</p>
    </div>
  );
}
