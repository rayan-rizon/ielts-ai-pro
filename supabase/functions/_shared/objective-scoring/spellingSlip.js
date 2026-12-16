import { parseIeltsAnswerVariations } from './answerValidation.js';

const MIN_LETTERS = 3;
// A plain range, not \p{L}: the mobile app runs this file on another engine.
const NOT_LETTERS = /[^a-z\u00c0-\u024f]/g;

const tidy = (value) =>
  String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/^(a|an|the)\s+/, '')
    .replace(/[.,;:!?]+$/, '')
    .replace(/\s+/g, ' ');

/** Words only: a picked letter, a numeral or a number is right or wrong, never misspelled. */
const isWord = (text) =>
  text.replace(NOT_LETTERS, '').length >= MIN_LETTERS && !/\d/.test(text) && !/^[ivx]+$/.test(text);

/** Letters to fix; two neighbours swapped ("behaviuor") count as one. */
function editDistance(a, b) {
  const rows = [Array.from({ length: b.length + 1 }, (_, index) => index)];
  for (let i = 1; i <= a.length; i += 1) {
    rows.push([i]);
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1];
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      rows[i][j] = Math.min(
        rows[i - 1][j - 1] + (same ? 0 : 1),
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        swapped ? rows[i - 2][j - 2] + 1 : Infinity
      );
    }
  }
  return rows[a.length][b.length];
}

const plurals = (word) => [`${word}s`, `${word}es`, word.replace(/y$/, 'ies')];
const isPluralPair = (a, b) => plurals(a).includes(b) || plurals(b).includes(a);
const unspaced = (text) => text.replace(/[\s-]/g, '');

/** A letter or two off: one in a short word, up to a fifth of a long one. */
function isLettersOff(user, correct) {
  const longest = Math.max(user.length, correct.length);
  return longest > MIN_LETTERS && editDistance(user, correct) <= Math.max(1, longest * 0.2);
}

function slipKind(user, correct) {
  if (user === correct || ![user, correct].every(isWord)) return null;
  if (unspaced(user) === unspaced(correct)) return 'spacing';
  if (isPluralPair(user, correct)) return 'plural';
  return isLettersOff(user, correct) ? 'letters' : null;
}

/**
 * How a wrong answer misses the key by its spelling alone, or null when it does
 * not. An accepted answer can be one of several ("behaviour / behavior"), so
 * the closest one is returned with it. Never changes a mark.
 *
 * @returns {{kind: 'letters'|'plural'|'spacing', correct: string} | null}
 */
export function spellingSlip(userAnswer, correctAnswer) {
  const user = tidy(userAnswer);
  if (!isWord(user)) return null;
  const [closest] = parseIeltsAnswerVariations(String(correctAnswer ?? ''))
    .map((accepted) => ({ correct: accepted, kind: slipKind(user, tidy(accepted)) }))
    .filter(({ kind }) => kind)
    .sort((a, b) => editDistance(user, tidy(a.correct)) - editDistance(user, tidy(b.correct)));
  return closest ?? null;
}
