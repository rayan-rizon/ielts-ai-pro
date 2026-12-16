import { toUsSpelling } from './regionalSpelling.js';
import { numberWordsToFigures } from './writtenNumbers.js';

/**
 * How IELTS reads a written answer: the words and their spelling count, the
 * way they are typed does not. Capitals, punctuation round the answer, the
 * spacing of a number, figures or words, the order of a date and UK or US
 * spelling are all left to the candidate. Spelling, singular or plural, extra
 * words and split or joined words are marked, so nothing here forgives them.
 */
const MONTHS =
  'january|february|march|april|may|june|july|august|september|october|november|december';
const DAY = '(\\d{1,2}) ?(st|nd|rd|th)?';
const DAY_FIRST = new RegExp(`^(?:the )?${DAY}(?: of)? (${MONTHS})(?: (\\d{4}))?$`);
const MONTH_FIRST = new RegExp(`^(${MONTHS}) (?:the )?${DAY}(?: (\\d{4}))?$`);
const ORDINAL_NEXT = /(\d)(?!(?:st|nd|rd|th)\b)(?=[a-z])/g;
const ACCENTS = /[̀-ͯ]/g;

function plainCharacters(text) {
  return text
    .normalize('NFD')
    .replace(ACCENTS, '')
    .replace(/[‘’‛ʼ´`]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .toLowerCase();
}

/** Drops quotes and end punctuation typed round an answer, keeping those inside it. */
function withoutOuterMarks(text) {
  return text.replace(/^[\s'",;:!?]+/, '').replace(/[\s'".,;:!?]+$/, '');
}

function tidyFigures(text) {
  return text
    .replace(/\b([ap])\. ?m\b\.?/g, '$1m')
    .replace(
      /(^|[^\d,.])(\d{1,3}(?:,\d{3})+)(?![\d,])/g,
      (_, before, n) => before + n.replace(/,/g, '')
    )
    .replace(/^[£$€¥] */, '')
    .replace(/ *[£$€¥]$/, '')
    .replace(ORDINAL_NEXT, '$1 ')
    .replace(/(\d) *(?:%|per ?cent\b)/g, '$1%');
}

const ordinal = (day) => {
  if (day > 10 && day < 14) return 'th';
  return ['th', 'st', 'nd', 'rd'][day % 10] ?? 'th';
};

function dateOf(text) {
  const plain = text.replace(/,/g, ' ').replace(/ +/g, ' ');
  const dayFirst = plain.match(DAY_FIRST);
  const monthFirst = plain.match(MONTH_FIRST);
  if (!dayFirst && !monthFirst) return null;
  const [day, suffix, month, year] = dayFirst
    ? dayFirst.slice(1)
    : [monthFirst[2], monthFirst[3], monthFirst[1], monthFirst[4]];
  if (suffix && suffix !== ordinal(Number(day))) return null;
  return `${Number(day)} ${month} ${year ?? ''}`.trim();
}

/**
 * Answers whose spacing means nothing, each with the fewest characters that
 * make it safe to say so: a spaced number, a phone number with dashes, and a
 * code or postcode such as "DW30 7YZ" (digits with no word beside them).
 */
const CODES = [
  { shape: /^[\d ]+$/, atLeast: 4 },
  { shape: /^[\d -]+$/, atLeast: 7 },
  { shape: /^(?=.*\d)(?=.*[a-z])(?!.*[a-z]{4})[a-z\d -]+$/, atLeast: 4 },
];

function codeOf(text) {
  const joined = text.replace(/[ -]/g, '');
  const code = CODES.some(({ shape, atLeast }) => joined.length >= atLeast && shape.test(text));
  return code ? joined : null;
}

const MAX_FORMS = 2000;
const forms = new Map();

/** An answer as IELTS reads it: the same string for every accepted way to type it. */
export function writtenAnswer(value) {
  const key = String(value ?? '');
  const known = forms.get(key);
  if (known !== undefined) return known;
  const words = withoutOuterMarks(plainCharacters(key)).replace(/\s+/g, ' ');
  const text = tidyFigures(numberWordsToFigures(toUsSpelling(words)));
  const form = dateOf(text) ?? codeOf(text) ?? text;
  if (forms.size >= MAX_FORMS) forms.clear();
  forms.set(key, form);
  return form;
}
