import React from 'react';
import { Fact, Seen, Track } from '@/features/testing/report-desk/components/deskUi';
import { minimumWordsFor } from '../../utils/writingReportModel';
import { timeUsed } from '../resultFacts';
import { MarkSplit } from './MarkedSections';
import { BOTH_MINUTES, EXAM_MINUTES } from './writingDeskModel';

function wordsFact(t, feedback, taskType) {
  const count = Number(feedback.wordCount);
  if (!(count > 0)) return null;
  const minimum = minimumWordsFor(taskType);
  const short = Boolean(feedback.isBelowMinimumWordCount) || count < minimum;
  return {
    id: 'words',
    label: t('statWords'),
    value: count,
    body: (
      <>
        <Track fill={(count / minimum) * 100} short={short} />
        <p>{t(short ? 'statUnder' : 'statOver', { min: minimum })}</p>
      </>
    ),
  };
}

/** The clock covers the whole sitting, so it is read against both tasks when both are marked. */
function timeFact(t, seconds, taskType, bothMarked) {
  const value = timeUsed(seconds);
  if (!value) return null;
  const minutes = bothMarked ? BOTH_MINUTES : EXAM_MINUTES[taskType];
  return {
    id: 'time',
    label: t('statTime'),
    value,
    body: (
      <>
        <Track fill={(seconds / 60 / minutes) * 100} />
        <p>
          {bothMarked && t('bothTasksTime')} {t('timeLimit', { n: minutes })}
        </p>
      </>
    ),
  };
}

function lengthsFact(t, paragraphs) {
  if (paragraphs.length < 2) return null;
  const longest = Math.max(...paragraphs.map((entry) => entry.words));
  return {
    id: 'lengths',
    label: t('statParagraphs'),
    body: (
      <>
        <span className="rd-mini" aria-hidden="true">
          {paragraphs.map((entry, index) => (
            <i
              key={entry.index}
              className="rd-rise rd-on"
              style={{ height: `${(entry.words / longest) * 100}%`, '--i': index }}
            />
          ))}
        </span>
        <p className="rd-num">{paragraphs.map((entry) => entry.words).join(' / ')}</p>
        <p className="rd-sr">{t('statParagraphsNote')}</p>
      </>
    ),
  };
}

/** Length, time, fixes and marking: only what this attempt really has. */
export function WritingFacts({ t, feedback, content, sheet, seconds, bothMarked }) {
  const facts = [
    wordsFact(t, feedback, content.taskType),
    timeFact(t, seconds, content.taskType, bothMarked),
    {
      id: 'marks',
      label: t('statMarks'),
      value: sheet.all.length,
      body: <MarkSplit counts={sheet.counts} />,
    },
    lengthsFact(t, sheet.paragraphs),
    content.marking && {
      id: 'marking',
      label: t('statMarking'),
      value: feedback.scoreAgreement?.sampleCount > 1 && `${feedback.scoreAgreement.sampleCount}×`,
      body: <p>{content.marking}</p>,
    },
  ].filter(Boolean);
  return (
    <Seen early className="rd-card rd-stats">
      {facts.map(({ id, body, ...fact }) => (
        <Fact key={id} {...fact}>
          {body}
        </Fact>
      ))}
    </Seen>
  );
}
