// Small text helpers shared by the verifier modules.
const STOP = new Set(
  (
    'the a an of to in and or is are was were be been by for on with as at that this it its from which who whom ' +
    'their they them his her he she than then into about can could would should may might not no do does did ' +
    'have has had more most less such these those there what when where why how also only very much many some ' +
    'any all each other one two following passage writer statement'
  ).split(' ')
);

export const norm = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();
export const wordCount = (s) => (String(s).match(/\S+/g) || []).length;
export const answerId = (a) =>
  norm(a)
    .toUpperCase()
    .replace(/[^A-Z0-9 /]/g, '');
export const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const contentWords = (s) =>
  (
    String(s)
      .toLowerCase()
      .match(/[a-z]+/g) || []
  )
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ing|ed|es|s|ly)$/, ''));

/** Share of a's content words that also occur in b (null when a has none). */
export function overlap(a, b) {
  const x = new Set(contentWords(a));
  if (!x.size) return null;
  const y = new Set(contentWords(b));
  let shared = 0;
  x.forEach((w) => y.has(w) && shared++);
  return shared / x.size;
}

/** Whole-word (or whole-phrase) match, case-insensitive: "art" is not inside "quarter". */
export function containsPhrase(text, phrase) {
  const p = norm(phrase).toLowerCase();
  if (!p) return false;
  return new RegExp(`(^|[^a-z0-9])${escapeRe(p)}($|[^a-z0-9])`).test(String(text).toLowerCase());
}

/** Word index of an excerpt inside a passage, or -1. */
export function wordIndex(passage, excerpt) {
  const at = passage.indexOf(excerpt);
  return at < 0 ? -1 : wordCount(passage.slice(0, at));
}

/** Words around a word index, as text. */
export function wordWindow(passage, at, before, after = before) {
  const words = passage.split(/\s+/);
  return words.slice(Math.max(0, at - before), at + after).join(' ');
}

export function longestSharedRun(text, source, n) {
  const words = (s) =>
    String(s)
      .toLowerCase()
      .match(/[a-z0-9']+/g) || [];
  const grams = new Set();
  const src = words(source);
  for (let i = 0; i + n <= src.length; i++) grams.add(src.slice(i, i + n).join(' '));
  const t = words(text);
  for (let i = 0; i + n <= t.length; i++) {
    const g = t.slice(i, i + n).join(' ');
    if (grams.has(g)) return g;
  }
  return null;
}

const NUMBER_WORDS = { ONE: 1, TWO: 2, THREE: 3 };

/** Word limit stated in the instructions: { max, numbersFree } or null when none is stated. */
export function wordLimit(instructions) {
  const text = String(instructions).toUpperCase();
  const only = text.match(/\b(ONE|TWO|THREE) WORDS? ONLY\b/);
  const most = text.match(/NO MORE THAN (ONE|TWO|THREE) WORDS?/);
  const hit = only || most;
  if (!hit) return null;
  return { max: NUMBER_WORDS[hit[1]], numbersFree: /AND\s*\/\s*OR\s+A\s+NUMBER/.test(text) };
}

/** Words counted against a limit; with "AND/OR A NUMBER", figures do not count. */
export function countedWords(answer, numbersFree) {
  return norm(answer.replace(/[£$€]/g, ''))
    .split(' ')
    .filter((w) => w && !(numbersFree && /^[\d.,:]+$/.test(w))).length;
}
