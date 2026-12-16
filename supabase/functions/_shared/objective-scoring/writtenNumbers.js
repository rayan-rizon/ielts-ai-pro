/**
 * Numbers may be answered in words or figures. A number written in words at
 * the start of an answer becomes figures ("three weeks" -> "3 weeks"); it must
 * be spelled and built correctly, so "fourty" and "two zero" stay as they are.
 */
const SMALL =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' '
  );
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

/** Every reader takes the words and a position, and returns [value, next] or null. */
function readUnderHundred(words, at) {
  const small = SMALL.indexOf(words[at]);
  if (small > 0) return [small, at + 1];
  const tens = TENS.indexOf(words[at]);
  if (tens < 0) return null;
  const unit = SMALL.indexOf(words[at + 1]);
  const value = (tens + 2) * 10;
  return unit > 0 && unit < 10 ? [value + unit, at + 2] : [value, at + 1];
}

/** "... hundred [and] <rest>": the rest is optional, a dangling "and" is not part of it. */
function withRest(value, words, at, readRest) {
  const rest = readRest(words, words[at] === 'and' ? at + 1 : at);
  return rest ? [value + rest[0], rest[1]] : [value, at];
}

function readCount(words, at) {
  return words[at] === 'a' ? [1, at + 1] : readUnderHundred(words, at);
}

function readUnderThousand(words, at) {
  const [count, next] = readCount(words, at) ?? [];
  const isHundreds = count < 10 && words[next] === 'hundred';
  return isHundreds
    ? withRest(count * 100, words, next + 1, readUnderHundred)
    : readUnderHundred(words, at);
}

function readNumber(words) {
  const count = readUnderThousand(words, 0) ?? readCount(words, 0);
  if (count && words[count[1]] === 'thousand')
    return withRest(count[0] * 1000, words, count[1] + 1, readUnderThousand);
  return readUnderThousand(words, 0);
}

export function numberWordsToFigures(text) {
  // Only whole space-separated words: "two-thirds" is not the number two.
  const chunks = text.split(' ');
  const words = [];
  const endsChunk = new Set();
  for (const chunk of chunks) {
    words.push(...chunk.split('-'));
    endsChunk.add(words.length);
  }
  if (words.length === 1 && words[0] === 'zero') return '0';
  const read = readNumber(words);
  if (!read || !endsChunk.has(read[1])) return text;
  const chunksUsed = [...endsChunk].indexOf(read[1]) + 1;
  return [String(read[0]), ...chunks.slice(chunksUsed)].join(' ');
}
