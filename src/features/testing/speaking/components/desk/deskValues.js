import { spokenTime } from '@/features/testing/report-desk/deskStrings';

/** A length as time or words, whichever this report can measure. */
export const lengthText = (t, value) =>
  value.milliseconds === undefined
    ? t('wordsCount', { count: value.words })
    : spokenTime(t, value.milliseconds);

export const answerLength = (t, answer, basis) =>
  lengthText(t, basis === 'time' ? { milliseconds: answer.durationMs } : { words: answer.words });

const TAGS = {
  too_short: 'tagShort',
  no_reason: 'tagReason',
  no_example: 'tagExample',
  off_topic: 'tagTopic',
  vocabulary: 'tagWords',
};

export const issueTag = (t, answer, issue) =>
  issue === 'grammar'
    ? t('tagGrammar', { count: answer.feedback?.grammaticalErrors?.length || 1 })
    : t(TAGS[issue]);
