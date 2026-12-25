import { parseSrt } from '@/utils/parseSrt';
import { CAMBRIDGE_21_TEST_1_ID, cambridge21Test1Evidence } from './cambridge21Test1Evidence';
import { verifiedListeningTraps } from './verifiedListeningTraps';

function isCompleteTrap(entry) {
  return Boolean(entry?.trapPhrase && entry.answerPhrase && Array.isArray(entry.clip));
}

function clipContainsPhrases(entry, segments) {
  const [start, end] = entry.clip;
  const withinClip = segments.filter((segment) => segment.start >= start && segment.end <= end);
  const phrases = [entry.answerPhrase, entry.trapPhrase];
  return phrases.every((phrase) =>
    withinClip.some((segment) => segment.text.toLowerCase().includes(phrase.toLowerCase()))
  );
}

/**
 * Newer tests keep their traps in the section's explanation_data, which the
 * server withholds until the attempt is finished. Older ones are listed here.
 */
function sectionTrapEntries(testId, section) {
  if (testId === CAMBRIDGE_21_TEST_1_ID) return cambridge21Test1Evidence;
  return section?.explanation_data?.traps ?? verifiedListeningTraps[section?.audio_url];
}

export function buildSectionReviewEvidence(testId, section) {
  const entries = sectionTrapEntries(testId, section);
  if (!entries || !section?.srt_content) return {};
  const segments = parseSrt(section.srt_content);
  return Object.fromEntries(
    Object.entries(entries).filter(
      ([, entry]) => isCompleteTrap(entry) && clipContainsPhrases(entry, segments)
    )
  );
}
