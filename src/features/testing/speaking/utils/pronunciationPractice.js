import { SOUND_PAIRS, soundName } from './speakingDrillLibrary';

/*
 * The sound check names the sounds that were unclear. Tests checked before it did
 * only have unclear words, so for those the words are grouped by a sound their
 * spelling shows for certain.
 */
const VOICED_TH =
  /^(the|this|that|these|those|they|them|their|theirs|there|then|than|though|although|thus|with|within|without|smooth|clothes|breathe|bathe)$|ther(s|ed|ing)?$/;
const HARD_TH = /^(thai|thailand|thomas|thames|thyme)$/;

const SPELLINGS = [
  ['ð', (word) => word.includes('th') && VOICED_TH.test(word)],
  ['θ', (word) => word.includes('th') && !HARD_TH.test(word)],
  ['v', (word) => word.includes('v')],
  ['ʃ', (word) => word.includes('sh')],
  ['w', (word) => /^w(?!r|ho)/.test(word)],
  ['z', (word) => word.includes('z') && !word.includes('zz')],
  ['r', (word) => word.startsWith('r')],
  ['l', (word) => word.startsWith('l')],
];

/** "they're" → "they": the ending never changes which sound the word starts from. */
const stem = (word) =>
  String(word)
    .toLowerCase()
    .replace(/['’].*$/, '');

export const soundOfWord = (word) =>
  SPELLINGS.find(([, matches]) => matches(stem(word)))?.[0] ?? null;

const MOST_WORDS_EACH = 4;

const bare = (sound) =>
  String(sound)
    .replace(/[/[\]]/g, '')
    .trim();

const pairsFor = (sound) =>
  (SOUND_PAIRS[sound] || '')
    .split(',')
    .map((pair) => pair.split(' / ').map((word) => word.trim()))
    .filter((pair) => pair.length === 2);

const practiceFor = (sound, words = []) => ({
  sound,
  name: soundName(sound),
  words,
  pairs: pairsFor(sound),
});

/** Up to four sounds the check named itself, each with word pairs to say. */
export function practiceSounds(breakdown) {
  const said = Object.entries(breakdown?.soundWords ?? {});
  const wordsWith = (sound) =>
    said
      .filter(([name]) => bare(name) === sound)
      .flatMap(([, words]) => words)
      .slice(0, MOST_WORDS_EACH);
  return [...new Set((breakdown?.problematicSounds || []).map(bare))]
    .filter(Boolean)
    .slice(0, 4)
    .map((sound) => practiceFor(sound, wordsWith(sound)));
}

function unclearWords(breakdown) {
  const words = new Map();
  for (const { word } of breakdown?.wordIssues ?? []) {
    const key = String(word ?? '')
      .trim()
      .toLowerCase();
    if (/[a-z]{2}/.test(key) && !words.has(key)) words.set(key, String(word).trim());
  }
  return [...words.values()];
}

function groupBySound(words) {
  const groups = new Map();
  for (const word of words) {
    const sound = soundOfWord(word);
    if (sound) groups.set(sound, [...(groups.get(sound) ?? []), word]);
  }
  return [...groups].sort(([, a], [, b]) => b.length - a.length);
}

const MOST_SOUNDS = 3;
const MOST_OTHER_WORDS = 12;
/** Sounds many learners find hard, to fill up the practice and marked as extra. */
const COMMON_SOUNDS = ['θ', 'v', 'w'];
/** Both "th" sounds are one lesson: the same letters and the same mouth. */
const bothTh = (sound) => sound.replace('ð', 'θ');
const sameMouth = (item, sound) => bothTh(item.sound) === bothTh(sound);

function withCommonSounds(sounds) {
  const extra = COMMON_SOUNDS.filter((sound) => !sounds.some((item) => sameMouth(item, sound)));
  const room = Math.max(0, MOST_SOUNDS - sounds.length);
  return [
    ...sounds,
    ...extra.slice(0, room).map((sound) => ({ ...practiceFor(sound), extra: true })),
  ];
}

/**
 * What to practise: `found` from this recording, `clear` when every checked word
 * was fine, or `unchecked` when no sound sample was saved.
 */
export function buildSoundPractice(breakdown, sampleCount) {
  const named = practiceSounds(breakdown);
  const words = unclearWords(breakdown);
  if (!named.length && !words.length) {
    return {
      state: sampleCount > 0 ? 'clear' : 'unchecked',
      sounds: withCommonSounds([]),
      words: [],
    };
  }
  const grouped = groupBySound(words).slice(0, MOST_SOUNDS);
  const sounds = named.length
    ? named
    : grouped.map(([sound, own]) => practiceFor(sound, own.slice(0, MOST_WORDS_EACH)));
  const shown = new Set(sounds.flatMap((item) => item.words));
  return {
    state: 'found',
    sounds: withCommonSounds(sounds),
    words: words.filter((word) => !shown.has(word)).slice(0, MOST_OTHER_WORDS),
  };
}
