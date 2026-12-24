/** What the desktop Speaking report shows, derived only from the built report. */
import { UNTITLED } from './speakingReportHelpers';
import { answerIssues, lengthRatio, lengthStatus, targetFor } from './speakingReportInsights';

const SCORE_ROWS = [
  { id: 'fluency', label: 'skillFluency', help: 'helpFluency' },
  { id: 'lexical', label: 'skillWords', help: 'helpWords' },
  { id: 'grammar', label: 'skillGrammar', help: 'helpGrammar' },
  { id: 'pronunciation', label: 'skillSound', help: 'helpSound' },
];

/** All four scores, always; one that was not measured keeps a null score. */
export function speakingScoreRows(criteria, t, openable) {
  return SCORE_ROWS.map(({ id, label, help }) => ({
    id,
    label: t(label),
    note: t(help),
    score: criteria.find((row) => row.key === id)?.value ?? null,
    canOpen: Boolean(openable[id]),
  }));
}

const isShort = (answer, basis) => ['short', 'very-short'].includes(lengthStatus(answer, basis));

/** One answer with everything its row, bar and tags need. */
export function answerView(answer, basis) {
  const issues = answerIssues(answer, basis);
  const ratio = lengthRatio(answer, basis);
  return {
    ...answer,
    issues,
    ratio: ratio === null ? null : Math.min(1, ratio),
    tooShort: isShort(answer, basis),
    hasFixes: issues.some((issue) => issue !== 'too_short'),
  };
}

export function goalValue(answer, basis) {
  const target = targetFor(answer);
  return basis === 'time' ? { milliseconds: target.seconds * 1000 } : { words: target.words };
}

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** One answer of average length, standing for them all. */
const averageAnswer = (answers) => ({
  ...answers[0],
  durationMs: mean(answers.map((answer) => answer.durationMs)),
  words: Math.round(mean(answers.map((answer) => answer.words))),
});

function averageLength(answers, basis) {
  const { durationMs, words } = averageAnswer(answers);
  return basis === 'time' ? { milliseconds: durationMs } : { words };
}

/** How long the answers were next to the goal. Follow-ups to the talk have a goal of their own. */
function partLength(answers, basis) {
  if (!answers.length) return { average: null, goal: null };
  const same = answers.filter((answer) => targetFor(answer) === targetFor(answers[0]));
  return {
    average: averageLength(same, basis),
    goal: goalValue(answers[0], basis),
  };
}

/** The one part to raise first: the lowest band, and the shorter answers on a tie. */
function weakestPart(parts) {
  const scored = parts.filter((part) => part.band !== null && part.answers.length);
  if (scored.length < 2) return null;
  const low = Math.min(...scored.map((part) => part.band));
  if (scored.every((part) => part.band === low)) return null;
  const fullness = (part) => mean(part.answers.map((answer) => answer.ratio ?? 1));
  return scored
    .filter((part) => part.band === low)
    .sort((first, second) => fullness(first) - fullness(second))[0].number;
}

export function buildParts(report, views) {
  const parts = report.summary.parts.map((part, index) => {
    const answers = views.filter((answer) => answer.part === index + 1);
    return {
      number: index + 1,
      band: part.band,
      note: part.band === null ? '' : part.observation,
      answers,
      longEnough: answers.filter((answer) => !answer.tooShort).length,
      corrections: answers.reduce((sum, answer) => sum + corrections(answer).length, 0),
      ...partLength(answers, report.basis),
    };
  });
  const weakest = weakestPart(parts);
  return parts.map((part) => ({ ...part, raiseFirst: part.number === weakest }));
}

export const ANSWER_FILTERS = {
  all: () => true,
  short: (answer) => answer.tooShort,
  fixes: (answer) => answer.hasFixes,
};

/** Where the answers open: the top fix's example, else the first one to improve. */
export function openingAnswer(report, views, parts) {
  const example = report.topFix?.answer?.id;
  const first = parts.find((part) => part.raiseFirst)?.answers ?? [];
  return (
    views.find((answer) => answer.id === example) ??
    [...first, ...views].find((answer) => answer.issues.length) ??
    views[0] ??
    null
  );
}

const has = (issue) => (answer) => answer.issues.includes(issue);
const corrections = (answer) => answer.feedback?.grammaticalErrors ?? [];
const swaps = (answer) => answer.feedback?.betterWords ?? [];
const shortest = (answers) => [...answers].sort((a, b) => (a.ratio ?? 1) - (b.ratio ?? 1))[0];

function shortFix(views) {
  const hits = views.filter((answer) => answer.tooShort);
  if (!hits.length) return null;
  return { id: 'too_short', count: hits.length, answer: shortest(hits), text: 'fixShort' };
}

function linksFix(views) {
  const hits = views.filter((answer) => has('no_reason')(answer) || has('no_example')(answer));
  if (!hits.length) return null;
  return { id: 'links', count: hits.length, answer: hits[0], text: 'fixLinks' };
}

function topicFix(views) {
  const hits = views.filter(has('off_topic'));
  if (!hits.length) return null;
  return { id: 'off_topic', count: hits.length, answer: hits[0], text: 'fixTopic' };
}

const BRIEF = 28;
const brief = (wrong, right) => wrong && right && Math.max(wrong.length, right.length) <= BRIEF;

function grammarFix(views) {
  const all = views.flatMap((answer) => corrections(answer).map((error) => ({ answer, error })));
  if (!all.length) return null;
  const shown =
    all.find(({ error }) => brief(error.incorrect, error.correct)) ??
    [...all].sort((a, b) => a.error.incorrect.length - b.error.incorrect.length)[0];
  return {
    id: 'grammar',
    count: all.length,
    answer: shown.answer,
    text: 'fixGrammar',
    pen: { wrong: shown.error.incorrect, right: shown.error.correct },
  };
}

function wordsFix(views) {
  const hits = views.filter(has('vocabulary'));
  if (!hits.length) return null;
  const pairs = hits.flatMap((answer) => swaps(answer).map((swap) => ({ answer, swap })));
  const shown = pairs.find(({ swap }) => brief(swap.original, swap.better));
  return {
    id: 'vocabulary',
    count: hits.length,
    answer: shown?.answer ?? hits[0],
    text: 'fixWords',
    pen: shown ? { wrong: shown.swap.original, right: shown.swap.better } : null,
  };
}

function soundFix(_, sounds) {
  if (!sounds.length) return null;
  return { id: 'pronunciation', count: sounds.length, sound: sounds[0], text: 'fixSound' };
}

// The marker's advice is about one skill; these cards already cover that skill.
const CARD_FOR_SKILL = {
  grammar: 'grammar',
  lexical: 'vocabulary',
  pronunciation: 'pronunciation',
};

const alreadyCovered = ({ skill }, found) =>
  Boolean(skill) && found.some(({ id }) => id === CARD_FOR_SKILL[skill]);

/** The skill's plain name, as the score list has it, or the title the marker gave the tip. */
const tipTitle = ({ skill, title }) =>
  SCORE_ROWS.find(({ id }) => id === skill)?.label ?? (title === UNTITLED ? 'stepNext' : null);

const FIX_RULES = [topicFix, shortFix, grammarFix, linksFix, wordsFix, soundFix];
const TOP_FIX_ID = { no_reason: 'links', no_example: 'links' };

/**
 * Up to three things to work on. The report's own top fix leads, then the other
 * problems found in the answers, then the marker's written advice.
 */
export function buildFixes(report, views, sounds) {
  const found = FIX_RULES.map((rule) => rule(views, sounds)).filter(Boolean);
  const topIssue = report.topFix?.issue;
  const lead = TOP_FIX_ID[topIssue] ?? topIssue;
  found.sort((a, b) => Number(b.id === lead) - Number(a.id === lead));
  const advice = report.summary.improvements
    .filter((item) => !alreadyCovered(item, found))
    .map((item) => ({
      id: 'advice',
      text: tipTitle(item),
      title: item.title,
      body: item.content,
    }));
  return [...found, ...advice].slice(0, 3).map((fix) => ({ ...fix, total: views.length }));
}

/** The checks for a new try, as string keys rather than English sentences. */
const CHECK_KEYS = {
  length: 'checkLength',
  reason: 'checkReason',
  example: 'checkExample',
  topic: 'checkTopic',
  grammar: 'checkGrammar',
};
export const checkKey = (id) => CHECK_KEYS[id] ?? id;
