// Listening authenticity rules, measured on 200 published-standard questions
// (see references/research-findings.md).
import { spelledWords } from './spoken-answers.mjs';
import { wordCount, wordIndex, wordWindow } from './text-utils.mjs';

const CHOICE = new Set(['multiple_choice', 'matching_features', 'matching_headings']);
// Self-corrections and rejected values. "no," needs no trailing word boundary.
const CORRECTION =
  /\b(sorry|actually|i mean|wait|rather|instead|changed|correction|hang on|in fact|originally|was going to|used to|oh no)\b|\bno,|\bnot\b.{1,25}\bbut\b/i;
const DAY_TIME =
  /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|morning|afternoon|evening|\d{1,2}(:\d\d)?\s?(am|pm))\b/gi;
const NUMBER =
  /\b\d[\d,.:]*\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|double)\b/gi;
// Turn labels are written in capitals (MAN:, TUTOR:, ANNA:), so "Note:" or "First:" are not speakers.
const SPEAKER = /\b([A-Z]{2,}(?: [A-Z]{2,})?):/g;
const DIALOGUE_PARTS = new Set([0, 2]);

export const LISTENING_LIMITS = { minGapWords: 15, trapWindow: 40 };
// Part 1 and Part 3: share of answers with a trap nearby. Parts 2 and 4: at least one trapped answer.
const TRAPS_NEEDED = [
  { rate: 0.3, label: '30% of answers' },
  { count: 1, label: 'at least one answer' },
  { rate: 0.2, label: '20% of answers' },
  { count: 1, label: 'at least one answer' },
];

function checkSpeakers(ctx, si) {
  const speakers = new Set((ctx.passage.match(SPEAKER) || []).map((s) => s.slice(0, -1)));
  if (DIALOGUE_PARTS.has(si) && speakers.size < 2)
    ctx.fail('listening', `${ctx.S}: needs labelled turns for 2+ speakers.`);
  if (!DIALOGUE_PARTS.has(si) && speakers.size > 2)
    ctx.warn('listening', `${ctx.S}: should be a monologue (one main speaker).`);
}

// Measured answer mix per part: P1 mostly written, P2/P3 mostly letters, P4 all note completion.
const ANSWER_MIX = [
  (ctx, free) =>
    free < 6 &&
    ctx.fail('listening', `Part 1: ${free} written answers; published Part 1s have 6–10.`),
  (ctx, free) =>
    free > 4 && ctx.warn('listening', 'Part 2: published Part 2s are mostly letter answers.'),
  (ctx, free) =>
    free > 4 && ctx.warn('listening', 'Part 3: published Part 3s are mostly letter answers.'),
  (ctx, free) =>
    free < 10 &&
    ctx.fail(
      'listening',
      `Part 4: every item is note completion in published tests; found ${free}/10.`
    ),
];

function checkPartOneDictation(ctx) {
  if (!spelledWords(ctx.passage).length)
    ctx.fail('listening', 'Part 1 never spells a name aloud letter by letter.');
  if (!/\b(double|oh)\b|\b\d{4,}\b/i.test(ctx.passage))
    ctx.warn('listening', 'Part 1 dictates no phone number, postcode or code.');
}

// Listening scores matching only in list mode; shared text switches it to paragraph mode and scores 0.
function checkMatchingMode(ctx, section) {
  section.groups
    .filter((g) => g.type === 'matching_features' && g.text)
    .forEach((g) =>
      ctx.fail(
        'listening',
        `${ctx.S} Q${g.items[0].number}: Listening matching must not use group.text (it switches to paragraph mode and scores 0); put the plan description in the instructions or map_spec.`
      )
    );
}

const count = (text, re) => (text.match(re) || []).length;
const isDayOrTime = (answer) => {
  DAY_TIME.lastIndex = 0;
  const hit = DAY_TIME.test(answer);
  DAY_TIME.lastIndex = 0;
  return hit;
};
// Two values of the answer's own kind near it: only one of them is the answer.
const competingNumbers = (window, answer) => /\d/.test(answer) && count(window, NUMBER) >= 2;
const competingDays = (window, answer) => isDayOrTime(answer) && count(window, DAY_TIME) >= 2;

const hasTrap = (window, answer) =>
  CORRECTION.test(window) || competingNumbers(window, answer) || competingDays(window, answer);

function trapsNeeded(si, trapped, total) {
  const need = TRAPS_NEEDED[si];
  return need.rate ? trapped / total < need.rate : trapped < need.count;
}

// Each answer's position in the transcript (word index), skipping evidence that is not found.
const locate = (ctx, items) =>
  items
    .map((it) => ({ it, at: wordIndex(ctx.passage, it.explanation.passage_highlight) }))
    .filter(({ at }) => at >= 0);

function warnSpacing(ctx, located) {
  located.slice(1).forEach(({ it, at }, i) => {
    const gap = at - located[i].at;
    if (gap < LISTENING_LIMITS.minGapWords)
      ctx.warn(
        'spacing',
        `Q${it.number}: only ${Math.max(0, gap)} words after the previous answer; published median is ~50.`
      );
  });
}

function isTrapped(ctx, { it, at }) {
  const evidenceWords = wordCount(it.explanation.passage_highlight);
  const window = wordWindow(ctx.passage, at, LISTENING_LIMITS.trapWindow, evidenceWords);
  return hasTrap(window, it.answer.split('/')[0]);
}

function checkTrapsAndSpacing(ctx, items, si) {
  if (!items.length) return;
  const located = locate(ctx, items);
  warnSpacing(ctx, located);
  const trapped = located.filter((entry) => isTrapped(ctx, entry)).length;
  ctx.stats.trapRate.push(+(trapped / items.length).toFixed(2));
  if (trapsNeeded(si, trapped, items.length))
    ctx.fail(
      'traps',
      `${ctx.S}: ${trapped}/${items.length} answers have a correction or competing value nearby; published Part ${si + 1}s have ${TRAPS_NEEDED[si].label} trapped.`
    );
}

export function listeningChecks(ctx, section, si) {
  const items = section.groups.flatMap((g) => g.items.map((it) => ({ ...it, type: g.type })));
  checkSpeakers(ctx, si);
  ANSWER_MIX[si](ctx, items.filter((it) => !CHOICE.has(it.type)).length);
  if (si === 0) checkPartOneDictation(ctx);
  checkMatchingMode(ctx, section);
  checkTrapsAndSpacing(ctx, items, si);
}
