// Group- and item-level IELTS rules. Thresholds: references/research-findings.md.
import { answerHeard } from './spoken-answers.mjs';
import {
  answerId,
  containsPhrase,
  countedWords,
  overlap,
  wordCount,
  wordIndex,
  wordLimit,
  wordWindow,
} from './text-utils.mjs';

export const ITEM_LIMITS = {
  itemOverlapWarn: 0.6,
  itemOverlapFail: 0.8,
  booleanMaxShare: 0.6,
  headingSpare: 2,
  whyCorrectMaxWords: 45,
  distractorWindow: 150, // words either side of the evidence; further away is a give-away (Green & Hawkey)
};

// Official order rules: Reading TFNG/YNNG/MCQ/sentence/short answer follow the text;
// summaries, notes, tables, flow-charts and diagrams may not. Listening: everything follows the recording.
const READING_ORDERED = new Set([
  'true_false_not_given',
  'yes_no_not_given',
  'sentence_completion',
  'short_answer',
  'multiple_choice',
]);
export const CHOICE = new Set(['multiple_choice', 'matching_features', 'matching_headings']);
export const BOOLEAN = {
  true_false_not_given: ['TRUE', 'FALSE', 'NOT GIVEN'],
  yes_no_not_given: ['YES', 'NO', 'NOT GIVEN'],
};
const LABELS = 'ABCDEFGHIJKLMNO'.split('');

export const isFree = (type) => !CHOICE.has(type) && !BOOLEAN[type];
const isNotGiven = (it) => answerId(it.answer) === 'NOT GIVEN';
const optionText = (o) => (typeof o === 'string' ? o : o?.text || '');

// ---------- group rules ----------
function checkOrder(ctx, group, label) {
  const ordered = ctx.skill === 'listening' || READING_ORDERED.has(group.type);
  if (!ordered || group.select_count !== 1) return;
  const pos = group.items.map((it) => ctx.passage.indexOf(it.explanation.passage_highlight));
  const where = ctx.skill === 'reading' ? 'text' : 'recording';
  for (let i = 1; i < pos.length; i++) {
    const bothFound = pos[i] >= 0 && pos[i - 1] >= 0;
    if (bothFound && pos[i] < pos[i - 1])
      ctx.fail(
        'order',
        `${label}: Q${group.items[i].number}'s evidence comes before Q${group.items[i - 1].number}'s; this type must follow the ${where} order.`
      );
  }
}

function checkBalance(ctx, group, label) {
  const labels = BOOLEAN[group.type];
  if (!labels || group.items.length < 3) return;
  const counts = Object.fromEntries(labels.map((k) => [k, 0]));
  group.items.forEach(
    (it) => (counts[answerId(it.answer)] = (counts[answerId(it.answer)] || 0) + 1)
  );
  labels
    .filter((k) => !counts[k])
    .forEach((k) => ctx.fail('balance', `${label}: no ${k} answer; every label must appear.`));
  const top = Math.max(...Object.values(counts)) / group.items.length;
  if (top > ITEM_LIMITS.booleanMaxShare)
    ctx.warn('balance', `${label}: one label is ${Math.round(top * 100)}% of answers.`);
}

function checkHeadings(ctx, group, rawGroup, label) {
  if (group.type !== 'matching_headings') return;
  const opts = (rawGroup.options || []).length;
  const need = group.items.length + ITEM_LIMITS.headingSpare;
  if (opts < need)
    ctx.fail(
      'distractors',
      `${label}: ${opts} headings for ${group.items.length} paragraphs; need ${need}+.`
    );
  const used = group.items.map((it) => answerId(it.answer));
  if (new Set(used).size !== used.length)
    ctx.fail('distractors', `${label}: a heading is used twice.`);
}

// Wrong options must be grounded near the evidence (official faults: distractors with absent
// information, and give-away distractors from a distant part of the text). In Listening at least one
// must be heard: measured, 67% of wrong options are word-matched while the key is paraphrased.
function checkDistractors(ctx, number, wrongOptions, evidence) {
  const listening = ctx.skill === 'listening';
  const at = wordIndex(ctx.passage, evidence);
  const near = at < 0 ? ctx.passage : wordWindow(ctx.passage, at, ITEM_LIMITS.distractorWindow);
  const grounded = (text) => (overlap(text, ctx.passage) ?? 0) >= 0.5;
  const groundedNear = (text) => (overlap(text, near) ?? 0) >= 0.5;
  if (!wrongOptions.some(grounded)) {
    const msg = `Q${number}: no wrong option is ${listening ? 'heard in the recording' : 'grounded in the passage'}; the item is a giveaway.`;
    (listening ? ctx.fail : ctx.warn)('distractors', msg);
  } else if (!wrongOptions.some(groundedNear))
    ctx.warn(
      'distractors',
      `Q${number}: wrong options are only grounded far from the evidence (a give-away distractor).`
    );
}

const countLetter = (ctx, it) => {
  const letter = answerId(it.answer);
  ctx.stats.mcqLetters[letter] = (ctx.stats.mcqLetters[letter] || 0) + 1;
};

// The key itself must be paraphrased too, or the item is answered by word matching.
function checkCorrectOption(ctx, it, keyText) {
  const o = keyText ? overlap(keyText, it.explanation.passage_highlight) : null;
  if (o != null && o > ITEM_LIMITS.itemOverlapFail)
    ctx.fail(
      'paraphrase',
      `Q${it.number}: the correct option repeats ${Math.round(o * 100)}% of the evidence wording; paraphrase it.`
    );
}

function checkMcqItem(ctx, it, opts, need) {
  if (opts.length !== need)
    ctx.fail(
      'distractors',
      `Q${it.number}: ${opts.length} options; ${ctx.skill} MCQs have exactly ${need}.`
    );
  const correct = LABELS.indexOf(answerId(it.answer));
  const wrong = opts.filter((_, k) => k !== correct);
  checkDistractors(ctx, it.number, wrong, it.explanation.passage_highlight);
  checkCorrectOption(ctx, it, opts[correct]);
  countLetter(ctx, it);
}

function checkSingleMcq(ctx, group, rawGroup) {
  const need = ctx.skill === 'listening' ? 3 : 4;
  const optionsOf = (i) => (rawGroup.items[i].options || rawGroup.options || []).map(optionText);
  group.items.forEach((it, i) => checkMcqItem(ctx, it, optionsOf(i), need));
}

// "Choose TWO from five" / "THREE from seven": options = 2 × picks + 1.
function checkMultiMcq(ctx, group, rawGroup) {
  const opts = (rawGroup.options || []).map(optionText);
  const need = group.select_count * 2 + 1;
  const first = group.items[0].number;
  if (opts.length !== need)
    ctx.fail(
      'distractors',
      `Q${first}: choose-${group.select_count} questions need ${need} options; found ${opts.length}.`
    );
  const keys = new Set(group.items.map((it) => LABELS.indexOf(answerId(it.answer))));
  checkDistractors(
    ctx,
    first,
    opts.filter((_, k) => !keys.has(k)),
    group.items[0].explanation.passage_highlight
  );
  group.items.forEach((it) =>
    checkCorrectOption(ctx, it, opts[LABELS.indexOf(answerId(it.answer))])
  );
}

function checkMcq(ctx, group, rawGroup) {
  if (group.type !== 'multiple_choice') return;
  if (group.select_count > 1) checkMultiMcq(ctx, group, rawGroup);
  else checkSingleMcq(ctx, group, rawGroup);
}

// Shared structure (notes, summary, table, flow-chart) must not print any of its own answers.
function structureText(group) {
  return [group.text, ...(group.rows || []).flat(), ...(group.steps || [])]
    .filter(Boolean)
    .join('\n')
    .replace(/\[\d+\]/g, ' ');
}

// ---------- item rules ----------
function checkWordLimit(ctx, group, it, variations) {
  const limit = wordLimit(group.instructions);
  if (!limit) {
    ctx.fail(
      'word-limit',
      `Q${it.number}: the instructions must state the word limit (e.g. ONE WORD ONLY).`
    );
    return;
  }
  const over = variations.find((v) => countedWords(v, limit.numbersFree) > limit.max);
  if (over) ctx.fail('word-limit', `Q${it.number}: "${over}" breaks the ${limit.max}-word limit.`);
}

// Every written form in the key must be accepted by production scoring, or learners lose the mark.
// A "/" left inside a variation means scoring could not split the alternatives ("25%/25 per cent"),
// unless the whole variation is a fraction or date such as 3/4 or 12/05.
const unsplitAlternative = (v) => v.includes('/') && !/^[\d/]+$/.test(v);

function checkKeyScoreable(ctx, it, variations) {
  const broken = variations.find(
    (v) => unsplitAlternative(v) || !ctx.scoring.isAnswerCorrect(v, it.answer)
  );
  if (broken)
    ctx.fail(
      'key',
      `Q${it.number}: production scoring cannot accept "${broken}" for key "${it.answer}"; separate whole-answer alternatives with " / " and avoid symbols around "/".`
    );
}

function checkFreeAnswer(ctx, group, it, rawItem) {
  const variations = ctx.scoring.parseIeltsAnswerVariations(it.answer);
  checkWordLimit(ctx, group, it, variations);
  checkKeyScoreable(ctx, it, variations);
  const stem = it.text.replace(/\[\d+\]/g, ' ');
  const structure = structureText(group);
  const giveaway = variations.find((v) => containsPhrase(stem, v) || containsPhrase(structure, v));
  if (giveaway)
    ctx.fail(
      'giveaway',
      `Q${it.number}: the answer "${giveaway}" already appears in the question.`
    );
  if (ctx.skill === 'listening') checkHeard(ctx, it, variations, rawItem);
}

function checkHeard(ctx, it, variations, rawItem) {
  if (answerHeard(variations, it.explanation.passage_highlight, rawItem.spoken_form)) return;
  ctx.fail(
    'heard',
    `Q${it.number}: "${it.answer}" is not said, spelled or (via spoken_form) read aloud in its evidence.`
  );
}

// Exempt where published tests repeat the words on purpose: map/plan labels are place names said
// exactly as printed, and Listening form/note labels ("Cost per term: £___") echo the speaker.
const paraphraseExempt = (ctx, group, rawGroup, it) =>
  group.type === 'matching_headings' ||
  isNotGiven(it) ||
  Boolean(rawGroup.map_spec) ||
  (ctx.skill === 'listening' && isFree(group.type));

function checkParaphrase(ctx, group, rawGroup, it) {
  if (paraphraseExempt(ctx, group, rawGroup, it)) return;
  const o = overlap(it.text, it.explanation.passage_highlight);
  if (o == null) return;
  ctx.stats.overlaps.push(o);
  ctx.sectionOverlaps.push(o);
  const pct = Math.round(o * 100);
  if (o > ITEM_LIMITS.itemOverlapFail)
    ctx.fail(
      'paraphrase',
      `Q${it.number}: ${pct}% of the question's key words are copied from the evidence; paraphrase it.`
    );
  else if (o > ITEM_LIMITS.itemOverlapWarn)
    ctx.warn('paraphrase', `Q${it.number}: ${pct}% word overlap with the evidence.`);
}

const needsWhyWrong = (group, e) =>
  CHOICE.has(group.type) && !Object.keys(e.why_wrong || {}).length;
const needsSynonymMap = (it) => !it.explanation.synonym_map?.length && !isNotGiven(it);

function checkExplanation(ctx, group, it) {
  const e = it.explanation;
  if (wordCount(e.why_correct) > ITEM_LIMITS.whyCorrectMaxWords)
    ctx.fail(
      'explanation',
      `Q${it.number}: why_correct has ${wordCount(e.why_correct)} words; keep ≤ ${ITEM_LIMITS.whyCorrectMaxWords}.`
    );
  if (!e.trap) ctx.fail('explanation', `Q${it.number}: add a trap naming the planted distractor.`);
  if (needsWhyWrong(group, e))
    ctx.fail(
      'explanation',
      `Q${it.number}: choice items need why_wrong for the tempting wrong options.`
    );
  if (needsSynonymMap(it)) ctx.warn('explanation', `Q${it.number}: no synonym_map pair.`);
}

export function checkGroup(ctx, group, rawGroup) {
  const label = `${ctx.S} ${group.type} (Q${group.items[0].number}–${group.items.at(-1).number})`;
  checkOrder(ctx, group, label);
  checkBalance(ctx, group, label);
  checkHeadings(ctx, group, rawGroup, label);
  checkMcq(ctx, group, rawGroup);
  group.items.forEach((it, i) => {
    if (isFree(group.type)) checkFreeAnswer(ctx, group, it, rawGroup.items[i]);
    checkParaphrase(ctx, group, rawGroup, it);
    checkExplanation(ctx, group, it);
  });
}
