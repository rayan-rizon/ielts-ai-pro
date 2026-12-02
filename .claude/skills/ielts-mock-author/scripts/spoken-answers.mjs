// Is a written Listening answer actually heard in its evidence excerpt?
// Covers the three ways IELTS dictates answers: said verbatim, spelled letter by letter,
// or spoken as numbers ("twenty-five pounds fifty", "double four seven", "the fifteenth").
const UNITS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const ORDINALS = [
  '',
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'seventh',
  'eighth',
  'ninth',
  'tenth',
  'eleventh',
  'twelfth',
  'thirteenth',
  'fourteenth',
  'fifteenth',
  'sixteenth',
  'seventeenth',
  'eighteenth',
  'nineteenth',
  'twentieth',
];

const VALUE = new Map([
  ...UNITS.map((w, i) => [w, i]),
  ...TENS.map((w, i) => [w, i * 10]).filter(([w]) => w),
  ...ORDINALS.map((w, i) => [w, i]).filter(([w]) => w),
  ['oh', 0],
  ['thirtieth', 30],
]);
const REPEAT = { double: 2, triple: 3 };

const isTens = (v) => v >= 20 && v % 10 === 0;
const isDigit = (v) => v !== undefined && v < 10;

// Read one spoken number starting at toks[i]; returns [digits, nextIndex].
const isUnit = (v) => v > 0 && v < 10;
const SCALE = { hundred: 100, thousand: 1000 };

// "twenty" + "five" → 25.
function readTens(toks, i) {
  const v = VALUE.get(toks[i]);
  const next = VALUE.get(toks[i + 1]);
  return isTens(v) && isUnit(next) ? [v + next, i + 2] : [v, i + 1];
}

// "three hundred (and) twenty" → 320.
function readScale(toks, v, j) {
  let k = j + 1;
  if (toks[k] === 'and') k++;
  if (!VALUE.has(toks[k])) return [v * SCALE[toks[j]], k];
  const [rest, end] = readNumber(toks, k);
  return [v * SCALE[toks[j]] + Number(rest), end];
}

function readNumber(toks, i) {
  const [v, j] = readTens(toks, i);
  const [total, end] = SCALE[toks[j]] ? readScale(toks, v, j) : [v, j];
  return [String(total), end];
}

/** Digits a listener would write for a spoken phrase: "twenty-five pounds fifty" → "2550". */
export function spokenDigits(text) {
  const toks =
    String(text)
      .toLowerCase()
      .replace(/-/g, ' ')
      .match(/[a-z]+|\d+/g) || [];
  let out = '';
  for (let i = 0; i < toks.length;) {
    const t = toks[i];
    if (/^\d/.test(t)) {
      out += t;
      i++;
    } else if (REPEAT[t] && isDigit(VALUE.get(toks[i + 1]))) {
      out += String(VALUE.get(toks[i + 1])).repeat(REPEAT[t]);
      i += 2;
    } else if (VALUE.has(t)) {
      const [digits, next] = readNumber(toks, i);
      out += digits;
      i = next;
    } else i++;
  }
  return out;
}

/** Letters spoken one by one, with "double R" expanded: "B-A-double R-E" → "BARRE". */
export function spelledWords(text) {
  const runs =
    String(text).match(
      /\b(?:(?:double|triple)\s)?[A-Z](?:[-–,\s]+(?:(?:double|triple)\s)?[A-Z]\b)+/g
    ) || [];
  return runs
    .map((run) =>
      run
        .replace(/\b(double|triple)\s([A-Z])/g, (_, k, l) => l.repeat(REPEAT[k]))
        .replace(/[^A-Z]/g, '')
    )
    .filter((w) => w.length >= 3);
}

const letters = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');
const digitsOf = (s) => s.replace(/\D/g, '');
const wordsOf = (s) => (s.toLowerCase().match(/[a-z]{3,}/g) || []).filter((w) => !VALUE.has(w));

// A numeric key is heard when the spoken phrase gives the same digits and any key words (months, units).
function numberHeard(alt, spoken) {
  if (!spoken || !digitsOf(alt)) return false;
  if (spokenDigits(spoken) !== digitsOf(alt)) return false;
  return wordsOf(alt).every((w) => spoken.toLowerCase().includes(w));
}

/**
 * @param {string[]} alternatives  accepted written forms of the key
 * @param {string} evidence        exact transcript excerpt for the item
 * @param {string} [spokenForm]    exact transcript wording of a number answer
 */
export function answerHeard(alternatives, evidence, spokenForm) {
  const lower = evidence.toLowerCase();
  const spelled = spelledWords(evidence);
  const spoken = spokenForm && lower.includes(spokenForm.toLowerCase()) ? spokenForm : '';
  return alternatives.some((alt) => {
    const a = alt
      .toLowerCase()
      .replace(/[()£$€]/g, '')
      .trim();
    return (
      new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(
        lower
      ) ||
      spelled.includes(letters(alt)) ||
      numberHeard(alt, spoken)
    );
  });
}
