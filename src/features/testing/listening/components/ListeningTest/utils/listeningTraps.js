import { parseSrt } from '@/utils/parseSrt';
import { isBlankAnswer } from '@/components/results/test-results-modal/resultStats';
import { buildSectionReviewEvidence } from './catalogListeningEvidence';

/**
 * How the learner met a trap: answered correctly ("avoided"), answered
 * wrongly ("fell"), or left it blank ("skipped").
 */
export function getTrapStatus(result) {
  if (result?.isCorrect === true) return 'avoided';
  return isBlankAnswer(result?.userAnswer) ? 'skipped' : 'fell';
}

const hasKey = (result) => Boolean(result?.correctAnswer) && result.correctAnswer !== '—';

function scoredResultsByNumber(correctAnswersMap) {
  const byNumber = new Map();
  Object.values(correctAnswersMap ?? {})
    .filter(hasKey)
    .forEach((result) => {
      const number = Number.parseInt(result.questionNumber, 10);
      if (!byNumber.has(number)) byNumber.set(number, result);
    });
  return byNumber;
}

function sectionTraps(testId, section, partIndex, results) {
  const evidence = buildSectionReviewEvidence(testId, section);
  return Object.entries(evidence).flatMap(([key, entry]) => {
    const number = Number(key);
    const result = results.get(number);
    if (!result) return [];
    return [
      {
        ...entry,
        number,
        partIndex,
        audioUrl: section.audio_url,
        srtContent: section.srt_content,
        userAnswer: isBlankAnswer(result.userAnswer) ? '' : String(result.userAnswer),
        correctAnswer: String(result.correctAnswer),
        status: getTrapStatus(result),
      },
    ];
  });
}

/**
 * Every verified trap in the test, in question order, joined to the learner's
 * scored answer. A trap only counts when its audioscript clip contains both the
 * trap and the answer phrase (see buildSectionReviewEvidence).
 */
export function buildListeningTraps({ testId, sections, correctAnswersMap }) {
  const results = scoredResultsByNumber(correctAnswersMap);
  if (!testId || results.size === 0) return [];
  return (sections ?? [])
    .flatMap((section, partIndex) =>
      section?.audio_url ? sectionTraps(testId, section, partIndex, results) : []
    )
    .sort((a, b) => a.number - b.number);
}

const mentions = (text, phrases) =>
  phrases.some((phrase) => text.toLowerCase().includes(phrase.toLowerCase()));

/**
 * The audioscript lines spoken during the trap clip, joined into one passage.
 * Given the trap's phrases, it starts at the first line that holds one and
 * ends at the last, so a long clip does not bury the two marked phrases.
 */
export function getTrapExcerpt(srtContent, [start, end], trap = {}) {
  if (!srtContent) return '';
  const lines = parseSrt(srtContent)
    .filter((segment) => segment.start < end && segment.end > start)
    .map((segment) => segment.text.trim())
    .filter(Boolean);
  const phrases = [trap.trapPhrase, trap.answerPhrase].filter(Boolean);
  const first = lines.findIndex((line) => mentions(line, phrases));
  const last = lines.findLastIndex((line) => mentions(line, phrases));
  const trimmed = first === -1 ? '' : lines.slice(first, last + 1).join(' ');
  const keepsEveryPhrase = phrases.every((phrase) => mentions(trimmed, [phrase]));
  return keepsEveryPhrase && trimmed ? trimmed : lines.join(' ');
}

/** One line for the result card and the trap bar. */
export function trapHeadline({ fell, skipped }) {
  if (fell > 0) return `${fell} listening ${fell === 1 ? 'trap' : 'traps'} caught you`;
  return skipped > 0 ? 'No listening trap caught you' : 'You avoided every listening trap';
}

export function summarizeTraps(traps) {
  const counts = { fell: 0, avoided: 0, skipped: 0, total: traps.length };
  traps.forEach((trap) => {
    counts[trap.status] += 1;
  });
  return counts;
}
