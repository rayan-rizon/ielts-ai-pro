import { useMemo } from 'react';

function collectSounds(sample, sounds) {
  const items = sample.problematicSounds;
  if (!Array.isArray(items)) return;
  items.forEach((sound) => sounds.add(sound));
}

/** The learner's own words for each sound the check named. */
function collectSoundWords(sample, soundWords) {
  const items = sample.soundWords;
  if (!Array.isArray(items)) return;
  items.forEach(({ sound, words }) => {
    soundWords[sound] = [...new Set([...(soundWords[sound] ?? []), ...(words ?? [])])];
  });
}

function collectWordIssues(sample, wordIssues) {
  const items = sample.wordLevelFeedback;
  if (!Array.isArray(items)) return;
  wordIssues.push(...items);
}

function collectClarityNotes(sample, clarityNotes) {
  if (!sample.overallClarity) return;
  clarityNotes.push(sample.overallClarity);
}

function processSample(sample, { sounds, soundWords, wordIssues, clarityNotes }) {
  collectSounds(sample, sounds);
  collectSoundWords(sample, soundWords);
  collectWordIssues(sample, wordIssues);
  collectClarityNotes(sample, clarityNotes);
}

function collectPronunciationData(allPartsPronunciation) {
  const found = { sounds: new Set(), soundWords: {}, wordIssues: [], clarityNotes: [] };

  for (const scores of Object.values(allPartsPronunciation)) {
    if (!Array.isArray(scores)) continue;
    scores.filter(Boolean).forEach((s) => processSample(s, found));
  }

  return found;
}

function deduplicateWordIssues(wordIssues) {
  const seen = new Set();
  return wordIssues.filter((w) => {
    if (!w?.word || seen.has(w.word)) return false;
    seen.add(w.word);
    return true;
  });
}

export function buildPronunciationBreakdown(allPartsPronunciation) {
  if (!allPartsPronunciation) return null;

  const { sounds, soundWords, wordIssues, clarityNotes } =
    collectPronunciationData(allPartsPronunciation);

  if (sounds.size === 0 && wordIssues.length === 0) return null;

  return {
    problematicSounds: [...sounds],
    soundWords,
    wordIssues: deduplicateWordIssues(wordIssues),
    clarityNotes,
  };
}

export default function usePronunciationBreakdown(allPartsPronunciation) {
  return useMemo(() => buildPronunciationBreakdown(allPartsPronunciation), [allPartsPronunciation]);
}
