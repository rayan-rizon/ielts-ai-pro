/** Pure views of a Writing report for the desktop desk. */
import { bandGoal, goalTextKey } from '../bandGoals';
import { reportedWords } from '../reportViewModel';

export const MARK_GROUPS = ['grammar', 'words', 'clarity'];
export const GROUP_LABELS = {
  grammar: 'groupGrammar',
  words: 'groupWords',
  clarity: 'groupClarity',
};
export const EXAM_MINUTES = { 'Task 1': 20, 'Task 2': 40 };
export const BOTH_MINUTES = 60;

const flat = (text) =>
  String(text || '')
    .replace(/\s+/g, ' ')
    .trim();

export const writingScoreRows = (criteria) =>
  criteria.map(({ id, label, help, score }) => ({ id, label, note: help, score }));

/** The criterion the marker put first, used when all four scores are level. */
export const markersPick = (criteria, step) =>
  criteria.find((row) => row.label === step?.criterion)?.id;

const countByGroup = (marks) =>
  Object.fromEntries(
    MARK_GROUPS.map((group) => [group, marks.filter((mark) => mark.group === group).length])
  );

/**
 * The essay with every fix put back where it belongs, plus the fixes whose words
 * are not in the essay any more, so no fix is dropped without saying so.
 */
export function buildSheet({ essayMap, marked, fixes }) {
  const byNumber = new Map(
    fixes.flatMap((group) => group.items.map((item) => [item.n, { ...item, group: group.id }]))
  );
  const placed = new Set();
  const paragraphs = essayMap.map((entry) => {
    const pieces = (marked[entry.index] || []).map((segment) => {
      const fix = segment.n === null ? null : byNumber.get(segment.n);
      if (fix) placed.add(fix.n);
      return { text: segment.text, good: segment.kind === 'good', fix: fix ?? null };
    });
    const marks = pieces.map((piece) => piece.fix).filter(Boolean);
    const text = flat(pieces.map((piece) => piece.text).join(''));
    return { ...entry, pieces, marks, text, counts: countByGroup(marks) };
  });
  const all = [...byNumber.values()];
  return {
    paragraphs,
    all,
    counts: countByGroup(all),
    unplaced: all.filter((fix) => !placed.has(fix.n)),
  };
}

/** The paragraph a quotation comes from, or null when it is not in the essay. */
export function paragraphWith(paragraphs, quotation) {
  const needle = flat(quotation).toLowerCase();
  if (!needle) return null;
  return paragraphs.find((entry) => entry.text.toLowerCase().includes(needle))?.index ?? null;
}

/** Where to start reading: most fixes first, a body paragraph on a tie. */
export function openingParagraph(paragraphs) {
  const body = (entry) => (entry.role === 'body' ? 1 : 0);
  const [first] = [...paragraphs].sort(
    (a, b) => b.marks.length - a.marks.length || body(b) - body(a) || a.index - b.index
  );
  return first?.index ?? 0;
}

const PEN_LENGTH = 26;
const fitsPen = (fix) =>
  Boolean(fix.replacement) && Math.max(fix.original.length, fix.replacement.length) <= PEN_LENGTH;
const asPen = (fix) => (fix ? { wrong: fix.original, right: fix.replacement } : null);

/** A short correction inside the quoted words, to draw instead of only quoting. */
const penInside = (evidence, all) =>
  asPen(all.find((fix) => fitsPen(fix) && flat(evidence).includes(flat(fix.original))));

export const shortPen = (all, group) =>
  asPen(all.find((fix) => fix.group === group && fitsPen(fix)));

/** An issue with an action reads as "do this"; the issue is what happens now. */
const wording = (step) =>
  step.kind !== 'length' && step.issue && step.action
    ? { title: step.action, body: step.issue }
    : { title: step.title || step.issue || step.action, body: step.body || '' };

/** The band to aim for next on the first card, and the text that describes it. */
function goalFor(step, score, { target, taskType }) {
  const band = bandGoal(score, target);
  if (!band) return null;
  return { band, key: goalTextKey(step.official || step.criterion, taskType, band) };
}

/** The next step reads the other way round from the rest: its body is the action. */
const asPriority = (step) =>
  step.kind === 'length'
    ? step
    : { ...step, issue: step.body ? step.title : '', action: step.body };

const evidenceIn = (evidence, sheet) => ({
  // Some saved quotes are only a dash or a mark, which shows nothing.
  evidence: /\p{L}/u.test(evidence || '') ? evidence : '',
  pen: evidence ? penInside(evidence, sheet.all) : null,
  paragraph: paragraphWith(sheet.paragraphs, evidence),
});

/** The word limit when it was missed, then every one of the marker's own priorities. */
export function priorityCards({ nextStep, criteria, taskType }, sheet, target) {
  if (!nextStep) return [];
  return [asPriority(nextStep), ...nextStep.rest].map((step, index) => {
    const score = criteria.find((row) => row.label === step.criterion)?.score ?? null;
    return {
      ...wording(step),
      kind: step.kind === 'length' ? 'length' : 'priority',
      criterion: step.criterion,
      score,
      ...evidenceIn(step.evidenceText, sheet),
      goal: index === 0 ? goalFor(step, score, { target, taskType }) : null,
    };
  });
}

/** The marker's word ideas; `context` is the usage note kept when a word is saved. */
export const wordsToUse = (vocabulary) =>
  reportedWords(vocabulary).map(({ original, alternatives }) => ({
    original,
    better: alternatives[0],
    also: alternatives.slice(1),
    context: vocabulary.find((entry) => flat(entry?.original) === original)?.context,
  }));
