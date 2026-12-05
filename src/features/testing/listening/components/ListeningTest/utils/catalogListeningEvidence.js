import { parseSrt } from '@/utils/parseSrt';
import { CAMBRIDGE_21_TEST_1_ID, cambridge21Test1Evidence } from './cambridge21Test1Evidence';
import { verifiedListeningTraps } from './verifiedListeningTraps';

function clipContainsPhrases(entry, segments) {
  const [start, end] = entry.clip;
  const withinClip = segments.filter((segment) => segment.start >= start && segment.end <= end);
  const phrases = [entry.answerPhrase, entry.trapPhrase];
  return phrases.every((phrase) =>
    withinClip.some((segment) => segment.text.toLowerCase().includes(phrase.toLowerCase()))
  );
}

export function buildSectionReviewEvidence(testId, section) {
  const entries =
    testId === CAMBRIDGE_21_TEST_1_ID
      ? cambridge21Test1Evidence
      : verifiedListeningTraps[section?.audio_url];
  if (!entries || !section?.srt_content) return {};
  const segments = parseSrt(section.srt_content);
  return Object.fromEntries(
    Object.entries(entries).filter(
      ([, entry]) => entry.trapPhrase && clipContainsPhrases(entry, segments)
    )
  );
}
