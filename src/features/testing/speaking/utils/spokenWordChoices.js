import { normalizeVocabularyTerm } from '@/features/testing/writing/hooks/useWritingVocabularySave';

/**
 * More exact words for the everyday ones learners lean on when they speak. A
 * fixed, reviewed list, so it is instant and never invents a word. Only words
 * with one clear use are here: "like" and "hard" would need the sentence.
 */
const CHOICES = {
  good: ['excellent', 'enjoyable', 'useful'],
  nice: ['pleasant', 'lovely', 'friendly'],
  bad: ['terrible', 'harmful', 'disappointing'],
  big: ['huge', 'major', 'large'],
  small: ['tiny', 'compact', 'modest'],
  very: ['extremely', 'especially', 'incredibly'],
  important: ['essential', 'valuable', 'vital'],
  interesting: ['fascinating', 'engaging', 'absorbing'],
  beautiful: ['stunning', 'lovely', 'gorgeous'],
  happy: ['delighted', 'pleased', 'cheerful'],
  sad: ['upset', 'unhappy', 'disappointed'],
  easy: ['simple', 'straightforward', 'effortless'],
  difficult: ['challenging', 'demanding', 'tough'],
  problem: ['issue', 'challenge', 'difficulty'],
  problems: ['issues', 'challenges', 'difficulties'],
  many: ['plenty of', 'lots of', 'numerous'],
  think: ['believe', 'feel', 'would say'],
  help: ['support', 'assist'],
  helps: ['supports', 'assists'],
  busy: ['hectic', 'packed'],
  tired: ['exhausted', 'worn out'],
  boring: ['dull', 'tedious'],
  famous: ['well-known', 'popular', 'renowned'],
  expensive: ['costly', 'pricey'],
  cheap: ['affordable', 'inexpensive'],
  different: ['various', 'distinct', 'unusual'],
  delicious: ['tasty', 'mouth-watering'],
};

const MOST_CHOICES = 4;

const wordsOf = (text) =>
  String(text ?? '')
    .toLowerCase()
    .match(/[a-z]+(?:-[a-z]+)*/g) ?? [];

const MOST_SWAPS = 5;

/** A swap can be shown when it is whole and its word was really said. */
const usable = (text) => (entry) =>
  ['original', 'better', 'reason'].every((field) => entry?.[field]) &&
  text.includes(entry.original);

/** The marker's own word swaps, each once, and only for words that were really said. */
export function betterSpeakingWords(answers) {
  const distinct = new Map();
  const swaps = answers.flatMap(({ text, feedback }) =>
    (feedback?.betterWords ?? []).filter(usable(text))
  );
  for (const { original, better, reason } of swaps) {
    const key = normalizeVocabularyTerm(original);
    if (key && !distinct.has(key)) distinct.set(key, { original, better, reason });
  }
  return [...distinct.values()].slice(0, MOST_SWAPS);
}

/**
 * Everyday words this learner really said, most used first, with stronger options.
 * They fill the room the marker's own swaps leave, and never repeat one of them.
 */
export function spokenWordChoices(answers, swaps = []) {
  const covered = new Set(swaps.flatMap(({ original }) => wordsOf(original)));
  const counts = new Map();
  for (const { text } of answers) {
    for (const word of wordsOf(text)) {
      if (Object.hasOwn(CHOICES, word) && !covered.has(word))
        counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort(([, a], [, b]) => b - a)
    .slice(0, Math.max(0, MOST_CHOICES - swaps.length))
    .map(([original, count]) => {
      const [better, ...also] = CHOICES[original];
      return { original, better, also, count };
    });
}
