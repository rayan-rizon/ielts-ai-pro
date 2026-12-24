import { cleanFeedbackText } from './feedbackFormatting';
import { reportT } from '../report/reportStrings';

// Callers pass the learner's translator; English is the default everywhere.
const ENGLISH = reportT('en');

/**
 * Everything the Writing report shows, derived from one saved feedback object.
 * Pure functions only, so the panel and the PDF can share them and tests can
 * cover them without rendering.
 *
 * Wording is written for Band 4.5–6.5 learners: the four official criterion
 * names, each with a plain question as help, and no truncation anywhere.
 */

export const CRITERIA = [
  {
    id: 'task',
    keys: ['TaskAchievement', 'TaskResponse'],
    labelKey: { 'Task 1': 'criterionTask1', 'Task 2': 'criterionTask2' },
    official: { 'Task 1': 'Task Achievement', 'Task 2': 'Task Response' },
    helpKey: { 'Task 1': 'helpTask1', 'Task 2': 'helpTask2' },
  },
  {
    id: 'organisation',
    keys: ['CoherenceAndCohesion'],
    labelKey: 'criterionOrganisation',
    official: 'Coherence and Cohesion',
    helpKey: 'helpOrganisation',
  },
  {
    id: 'vocabulary',
    keys: ['LexicalResource'],
    labelKey: 'criterionVocabulary',
    official: 'Lexical Resource',
    helpKey: 'helpVocabulary',
  },
  {
    id: 'grammar',
    keys: ['GrammaticalRangeAndAccuracy'],
    labelKey: 'criterionGrammar',
    official: 'Grammatical Range and Accuracy',
    helpKey: 'helpGrammar',
  },
];

const pick = (value, taskType) => (typeof value === 'object' ? value[taskType] : value);

const criterionLabel = (criterion, taskType, t) => t(pick(criterion.labelKey, taskType));

const MODEL_CRITERION = { task: 0, coherence: 1, vocabulary: 2, grammar: 3 };

export const modelCriterionLabel = (id, taskType, t) =>
  criterionLabel(CRITERIA[MODEL_CRITERION[id]], taskType, t);

export const taskTypeOf = (feedback) => (feedback?.taskType === 'Task 2' ? 'Task 2' : 'Task 1');

function scoreFor(criteriaScores, keys) {
  for (const key of keys) {
    const score = Number(criteriaScores?.[key]);
    if (Number.isFinite(score)) return score;
  }
  return null;
}

/** The four criteria with plain labels, the marker's reason (when saved) and the lowest flagged. */
export function buildCriteria(feedback, t = ENGLISH) {
  const taskType = taskTypeOf(feedback);
  const notes = feedback?.criterionNotes || {};
  const rows = CRITERIA.map((criterion) => ({
    id: criterion.id,
    label: criterionLabel(criterion, taskType, t),
    official: pick(criterion.official, taskType),
    help: t(pick(criterion.helpKey, taskType)),
    note: cleanFeedbackText(criterion.keys.map((key) => notes[key]).find(Boolean) || ''),
    score: scoreFor(feedback?.criteriaScores, criterion.keys),
  })).filter((row) => row.score != null);

  const scores = rows.map((row) => row.score);
  const min = Math.min(...scores);
  const allEqual = scores.length > 0 && scores.every((score) => score === scores[0]);
  return rows.map((row) => ({ ...row, isLowest: !allEqual && row.score === min }));
}

// Saved reports use a few aliases for the same criterion.
const PRIORITY_LABELS = {
  'Task Achievement': 'criterionTask1',
  'Task Response': 'criterionTask2',
  'Coherence & Cohesion': 'criterionOrganisation',
  'Coherence and Cohesion': 'criterionOrganisation',
  'Lexical Resource': 'criterionVocabulary',
  Grammar: 'criterionGrammar',
  'Grammar & Accuracy': 'criterionGrammar',
  'Grammatical Range and Accuracy': 'criterionGrammar',
};

const plainCriterion = (label, t) =>
  Object.hasOwn(PRIORITY_LABELS, label) ? t(PRIORITY_LABELS[label]) : cleanFeedbackText(label);

function legacyPriorities(feedback) {
  const weaknesses = Array.isArray(feedback?.weaknesses) ? feedback.weaknesses : [];
  const suggestions = Array.isArray(feedback?.suggestions) ? feedback.suggestions : [];
  return weaknesses
    .filter((issue) => !/\bword(?:s| count| length)\b/i.test(issue))
    .slice(0, 3)
    .map((issue, index) => ({
      criterion: '',
      issue,
      action: suggestions[index] || '',
    }));
}

/** Priorities in full, with the essay passage each one points at (when it has one). */
export function buildPriorities(feedback, t = ENGLISH) {
  const source =
    Array.isArray(feedback?.priorities) && feedback.priorities.length
      ? feedback.priorities
      : legacyPriorities(feedback);
  return source
    .filter(Boolean)
    .slice(0, 3)
    .map((priority) => ({
      criterion: plainCriterion(priority.criterion, t),
      // The marker's English name, which band goals are matched against.
      official: cleanFeedbackText(priority.criterion),
      issue: cleanFeedbackText(priority.issue, { dropHeading: true }),
      action: cleanFeedbackText(priority.action, { dropHeading: true }),
      evidenceText: cleanFeedbackText(priority.evidenceText) || null,
    }))
    .filter((priority) => priority.issue || priority.action);
}

export const minimumWordsFor = (taskType) => (taskType === 'Task 2' ? 250 : 150);

/**
 * The one thing to do next. Being under the word limit comes first, because it
 * caps the task score whatever else is fixed; otherwise it is the marker's
 * top priority.
 */
export function buildNextStep(feedback, priorities, t = ENGLISH) {
  const taskType = taskTypeOf(feedback);
  const taskLabel = criterionLabel(CRITERIA[0], taskType, t);
  const minimum = minimumWordsFor(taskType);
  const wordCount = Number(feedback?.wordCount);
  if (feedback?.isBelowMinimumWordCount && Number.isFinite(wordCount)) {
    return {
      kind: 'length',
      criterion: taskLabel,
      official: pick(CRITERIA[0].official, taskType),
      title: t('lengthTitle', { min: minimum }),
      body: t(taskType === 'Task 2' ? 'lengthBodyTask2' : 'lengthBodyTask1', {
        count: wordCount,
        min: minimum,
        criterion: taskLabel,
      }),
      evidenceText: null,
      rest: priorities,
    };
  }
  const [first, ...rest] = priorities;
  if (!first) return null;
  return {
    kind: 'priority',
    criterion: first.criterion,
    official: first.official,
    title: first.issue || first.action,
    body: first.issue ? first.action : '',
    evidenceText: first.evidenceText,
    rest,
  };
}

const MISTAKE_GROUPS = [
  {
    id: 'grammar',
    labelKey: 'groupGrammar',
    types: ['grammar', 'spelling'],
    skill: 'grammar',
  },
  { id: 'words', labelKey: 'groupWords', types: ['vocabulary', 'style'], skill: 'vocabulary' },
  { id: 'clarity', labelKey: 'groupClarity', types: ['clarity'], skill: null },
];

/**
 * Every fix, grouped so related ones sit together. A replacement is shown as
 * "you wrote → change to"; advice without a replacement is shown as advice,
 * never as text to paste in.
 */
export function buildMistakeGroups(feedback, t = ENGLISH) {
  const annotations = (Array.isArray(feedback?.annotations) ? feedback.annotations : []).filter(
    (annotation) =>
      annotation &&
      annotation.severity !== 'positive' &&
      annotation.type !== 'positive' &&
      cleanFeedbackText(annotation.originalText)
  );

  const items = annotations.length
    ? annotations.map((annotation) => ({
        type: annotation.type,
        original: cleanFeedbackText(annotation.originalText),
        replacement: cleanFeedbackText(annotation.replacementText),
        advice: annotation.replacementText ? '' : cleanFeedbackText(annotation.suggestion),
        explanation: cleanFeedbackText(annotation.explanation, { dropHeading: true }),
        annotation,
      }))
    : (Array.isArray(feedback?.corrections) ? feedback.corrections : []).map((item) => ({
        type: 'grammar',
        original: cleanFeedbackText(item.original),
        replacement: cleanFeedbackText(item.correction),
        advice: '',
        explanation: cleanFeedbackText(item.explanation, { dropHeading: true }),
        annotation: null,
      }));

  return MISTAKE_GROUPS.map((group) => ({
    ...group,
    label: t(group.labelKey),
    items: items.filter(
      (item) =>
        group.types.includes(item.type) ||
        (group.id === 'clarity' && !MISTAKE_GROUPS.some((g) => g.types.includes(item.type)))
    ),
  })).filter((group) => group.items.length > 0);
}

/**
 * Saved notes can lose the quote mark at either end ("only 45% are…” makes…",
 * "“44%” and “7%.") when an older server trimmed them. Put it back so each
 * quote reads as one.
 */
export function restoreOuterQuotes(text) {
  const firstOpen = text.indexOf('“');
  const firstClose = text.indexOf('”');
  const lostStart = firstClose !== -1 && (firstOpen === -1 || firstClose < firstOpen);
  const lostEnd = text.lastIndexOf('“') > text.lastIndexOf('”');
  return `${lostStart ? '“' : ''}${text}${lostEnd ? '”' : ''}`;
}

export function buildStrengths(feedback) {
  return (Array.isArray(feedback?.strengths) ? feedback.strengths : [])
    .map((item) => restoreOuterQuotes(cleanFeedbackText(item, { dropHeading: true })))
    .filter(Boolean)
    .slice(0, 3);
}

/** How the band was decided, in plain words. Silent for reports from before multi-marking. */
export function describeMarking(agreement, t = ENGLISH) {
  const passes = Number(agreement?.sampleCount);
  if (!Number.isFinite(passes) || passes < 1) return '';
  if (passes === 1) return t(agreement?.confidence === 'high' ? 'markedOnceSecure' : 'markedOnce');
  const spread = Number(agreement?.maxSpread) || 0;
  const key = spread === 0 ? 'markedAgreed' : spread <= 0.5 ? 'markedClose' : 'markedMiddle';
  return t(key, { count: passes });
}

export function combinedWritingBand(feedbacks) {
  const task1 = Number(feedbacks?.['Task 1']?.overallBand);
  const task2 = Number(feedbacks?.['Task 2']?.overallBand);
  if (task1 > 0 && task2 > 0) return Math.round(((task1 + task2 * 2) / 3) * 2) / 2;
  return null;
}

const FEATURE_STOPWORDS = new Set(
  'the and with from that this than then into over each both most more less shows show chart graph table diagram figure presents reports stage stages their there which while about between'.split(
    ' '
  )
);

const featureWords = (text) =>
  (
    String(text)
      .toLowerCase()
      .match(/[a-z]+|\d+/g) || []
  )
    .filter((word) => (word.length >= 4 || /^\d+$/.test(word)) && !FEATURE_STOPWORDS.has(word))
    .map((word) => word.slice(0, 5));

/**
 * Whether the answer seems to mention a feature the marker saw: most of the
 * feature's key words (matched on their first five letters, so "rises" finds
 * "rising") appear in the essay. A pointer for the learner, not a grade.
 */
export function featureMentioned(feature, essay) {
  const wanted = [...new Set(featureWords(feature))];
  if (wanted.length === 0) return false;
  const have = new Set(featureWords(essay));
  const found = wanted.filter((word) => have.has(word)).length;
  return found / wanted.length >= 0.5;
}

const VISUAL_LABELS = new Map([
  ['line graph', 'visualLine'],
  ['bar chart', 'visualBar'],
  ['pie chart', 'visualPie'],
  ['table', 'visualTable'],
  ['map', 'visualMap'],
  ['process diagram', 'visualProcess'],
  ['mixed visuals', 'visualMixed'],
]);

const describedMessage = (seen, t) =>
  seen ? t('chartOk', { visual: t(seen) }) : t('chartOkUnknown');

/** With every feature found there is nothing left to add; the marker's note says what is off. */
function partialVerdict(features, seen, t) {
  const nothingMissing = features.length > 0 && features.every((feature) => feature.covered);
  return {
    status: 'warn',
    message: nothingMissing ? describedMessage(seen, t) : t('chartPartial'),
  };
}

function chartVerdict(analysis, features, t) {
  const seen = VISUAL_LABELS.get(analysis.visualType);
  const described = VISUAL_LABELS.get(analysis.responseVisualType);
  if (analysis.visualReadable === false)
    return { status: 'unknown', message: t('chartUnreadable') };
  if (analysis.alignment === 'mismatched')
    return {
      status: 'fault',
      message: t('chartMismatch', {
        visual: t(seen || 'visualUnknown'),
        described: described ? t(described) : t('somethingElse'),
      }),
    };
  if (analysis.alignment === 'partial') return partialVerdict(features, seen, t);
  if (analysis.alignment === 'uncertain')
    return { status: 'unknown', message: t('chartUncertain') };
  return { status: 'ok', message: describedMessage(seen, t) };
}

/**
 * What the marker saw in the Task 1 visual, and whether the answer matched it.
 * Null for Task 2 and for reports saved before chart analysis existed.
 */
export function buildChartCheck(feedback, t = ENGLISH) {
  const analysis = feedback?.taskAnalysis;
  const essayText = cleanFeedbackText(
    String(feedback?.originalSource || '').replace(/<[^>]*>/g, ' ')
  );
  if (taskTypeOf(feedback) !== 'Task 1' || !analysis) return null;

  const observed = Array.isArray(analysis.observedFeatures) ? analysis.observedFeatures : [];
  const features = observed
    .map((item, index) => ({
      english: cleanFeedbackText(item),
      shown: cleanFeedbackText(analysis.displayFeatures?.[index]),
    }))
    .filter((feature) => feature.english)
    .map(({ english, shown }) => ({
      text: shown || english,
      covered: featureMentioned(english, essayText),
    }));
  return {
    ...chartVerdict(analysis, features, t),
    features,
    limitations: cleanFeedbackText(analysis.limitations),
  };
}
