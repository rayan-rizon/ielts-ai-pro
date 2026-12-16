/**
 * What the Overview tab shows beyond the raw counts: the answer map by passage,
 * how far each band is, and how this result sits beside the last ones.
 *
 * Anything the result never stored stays null, so the card can say "not
 * recorded" instead of showing a confident zero.
 */
import { LISTENING_RAW_SCORE_THRESHOLDS, READING_RAW_SCORE_THRESHOLDS } from '@/lib/ieltsBandScore';
import { labelQuestionType } from './premiumAnalysis';
import { formatClock, sectionNoun } from './resultInsights';
import { STATUS, deriveResultStats } from './resultStats';

/** Below this share of answered questions, pace and habits are not read. */
const MIN_ANSWERED_SHARE = 0.25;
const LADDER_ROWS = 3;

/** A whole number from `least` up, or null for anything that was not stored. */
const wholeFrom = (value, least) => {
  const number = value == null ? NaN : Number(value);
  return Number.isInteger(number) && number >= least ? number : null;
};

const sectionOf = (detail = {}) => {
  const oneBased = wholeFrom(detail.sectionOrPart, 1);
  return wholeFrom(detail.sectionIndex, 0) ?? (oneBased === null ? null : oneBased - 1);
};

function detailsByNumber(testResults) {
  const byNumber = new Map();
  const details = Array.isArray(testResults?.responseDetails) ? testResults.responseDetails : [];
  details.forEach((detail) => {
    const key = Number(detail?.questionNumber);
    if (Number.isFinite(key)) byNumber.set(key, [...(byNumber.get(key) || []), detail]);
  });
  return byNumber;
}

function flagState(details) {
  const known = details.filter((detail) => detail?.wasFlagged != null);
  return known.length ? known.some((detail) => detail.wasFlagged === true) : null;
}

/** Listening never records answer changes, so an empty map there means nothing. */
function changeCounter(testResults, testType) {
  const counts = testType === 'listening' ? null : testResults?.answerChangeCounts;
  if (typeof (counts ?? undefined) !== 'object') return () => null;
  return (details) =>
    details.length
      ? details.reduce((sum, detail) => sum + (Number(counts[detail?.questionId]) || 0), 0)
      : null;
}

const typeOf = (detail = {}) => detail.type || detail.questionType || null;

function groupBySection(questions, noun) {
  const group = (key, label, own) => ({
    key,
    label,
    total: own.length,
    correct: own.filter((q) => q.status === STATUS.correct).length,
    questions: own,
  });
  if (!questions.length || questions.some((q) => q.section === null))
    return [group(0, 'All questions', questions)];
  return [...new Set(questions.map((q) => q.section))]
    .sort((a, b) => a - b)
    .map((key) =>
      group(
        key,
        `${noun} ${key + 1}`,
        questions.filter((q) => q.section === key)
      )
    );
}

export function deriveAnswerMap(testResults, testType = 'reading') {
  const details = detailsByNumber(testResults);
  const countChanges = changeCounter(testResults, testType);
  const noun = sectionNoun(testType);

  const questions = deriveResultStats(testResults).questions.map(({ qNum, status }) => {
    const own = details.get(qNum) || [];
    const type = typeOf(own[0]);
    const section = sectionOf(own[0]);
    return {
      qNum,
      status,
      type,
      typeLabel: type && labelQuestionType(type),
      section,
      sectionLabel: section === null ? null : `${noun} ${section + 1}`,
      changes: countChanges(own),
      flagged: flagState(own),
    };
  });

  return { questions, groups: groupBySection(questions, noun) };
}

export const hasTooFewAnswers = ({ total, skipped }) =>
  total > 0 && total - skipped < total * MIN_ANSWERED_SHARE;

export function deriveAnswerFacts(stats, seconds, testType = 'reading') {
  const answered = stats.correct + stats.wrong;
  // The recording sets the pace in Listening, and an abandoned paper's clock
  // says nothing about speed, so neither gets an average.
  const hasPace = testType !== 'listening' && seconds > 0 && answered >= stats.total / 2;
  return {
    answered,
    total: stats.total,
    accuracyWhenAnswered: answered > 0 ? Math.round((stats.correct / answered) * 100) : null,
    seconds: seconds > 0 ? seconds : null,
    averageSeconds: hasPace ? Math.round(seconds / stats.total) : null,
  };
}

const numberOr0 = (value) => Number(value) || 0;

/** The next few bands, always keeping the target in view however far it is. */
function nearestWithTarget(rows) {
  const shown = rows.slice(0, LADDER_ROWS);
  const far = rows.find((row) => row.isTarget);
  return far && !shown.includes(far) ? [...shown.slice(0, LADDER_ROWS - 1), far] : shown;
}

export function deriveBandLadder(testResults, testType = 'reading', targetBand = null) {
  const thresholds =
    testType === 'listening' ? LISTENING_RAW_SCORE_THRESHOLDS : READING_RAW_SCORE_THRESHOLDS;
  const correct = numberOr0(testResults?.correctAnswers);
  const total = numberOr0(testResults?.totalQuestions);
  const current = numberOr0(testResults?.bandScore);
  const target = Number(targetBand);

  const rows = Object.entries(thresholds)
    .map(([band, raw]) => {
      const need = Math.min(total, Math.ceil((raw / 40) * total));
      return {
        band: Number(band),
        need,
        more: need - correct,
        isTarget: Number(band) === target,
      };
    })
    .filter((row) => row.band > current && row.more > 0)
    .sort((a, b) => a.band - b.band);
  return nearestWithTarget(rows);
}

/** @param scores earlier attempts, newest first */
export function deriveBandHistory(bandScore, scores = []) {
  const earlier = scores.map((entry) => Number(entry?.score)).filter(Number.isFinite);
  if (!earlier.length) return null;
  const current = Number(bandScore) || 0;
  return {
    previous: earlier[0],
    change: current - earlier[0],
    best: Math.max(current, ...earlier),
    count: earlier.length + 1,
  };
}

const listOf = (items) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** Where the marks went by section. Ties are named together, never as one winner. */
export function describeSectionLosses(sections, testType = 'listening') {
  const noun = sectionNoun(testType);
  const totalLost = sections.reduce((sum, section) => sum + section.lost, 0);
  if (!totalLost) return 'No marks lost.';
  const most = Math.max(...sections.map((section) => section.lost));
  const marks = `${most} mark${most === 1 ? '' : 's'}`;
  const numbers = sections.flatMap((section, index) => (section.lost === most ? [index + 1] : []));
  if (numbers.length === 1) {
    return `${noun} ${numbers[0]} cost the most, at ${most} of ${totalLost} lost marks.`;
  }
  if (numbers.length === sections.length) {
    const all = numbers.length === 2 ? 'Both' : `All ${numbers.length}`;
    return `${all} ${noun.toLowerCase()}s lost ${marks} each.`;
  }
  return `${noun}s ${listOf(numbers)} each lost ${marks}.`;
}

export function describePace(flow) {
  if (!flow.hasTiming) return null;
  const over = flow.sections
    .filter((section) => section.overBudgetSeconds > 0)
    .sort((a, b) => b.overBudgetSeconds - a.overBudgetSeconds)[0];
  return over
    ? `${over.shortLabel} ran ${formatClock(over.overBudgetSeconds)} over its 20-minute share.`
    : 'Every timed passage stayed within 20 minutes.';
}

/** The section where a question type lost most, or null when it is a tie. */
export function worstSection(bySection, testType = 'reading') {
  const most = Math.max(0, ...(bySection || []));
  const at = (bySection || []).flatMap((lost, index) => (most > 0 && lost === most ? [index] : []));
  return at.length === 1 ? `${sectionNoun(testType)} ${at[0] + 1}` : null;
}
