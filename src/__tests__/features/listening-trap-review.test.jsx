import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import SyncedTranscript from '@/features/testing/listening/components/ListeningTest/components/SyncedTranscript';

import { buildSectionReviewEvidence } from '@/features/testing/listening/components/ListeningTest/utils/catalogListeningEvidence';

const audioUrl = 'https://media.ieltsai.pro/listening/c21-t1/part-2.mp3';
it('underlines the trap and highlights the answer inside the playing audioscript line', () => {
  render(
    <SyncedTranscript
      srtContent={
        '1\n00:01:49,100 --> 00:01:54,200\nUsually about eight people, but no more than 10.'
      }
      currentTime={111}
      evidenceReplay={{
        clip: [109, 115],
        trapPhrase: 'usually about eight people',
        answerPhrase: 'no more than 10',
      }}
    />
  );
  expect(screen.getByText('Usually about eight people').closest('mark')).toHaveClass('underline');
  expect(screen.getByText('no more than 10').closest('mark')).toHaveAttribute(
    'data-listening-evidence',
    'answer'
  );
  expect(screen.getByText('Usually about eight people').closest('[aria-current]')).toHaveAttribute(
    'aria-current',
    'true'
  );
});

it('does not turn an ordinary transcript highlight into a trap', () => {
  const section = {
    audio_url: audioUrl,
    srt_content: '1\n00:01:57,000 --> 00:02:04,000\nYour transport costs are covered.',
    transcript_highlights: [{ question_number: 11, phrase: 'transport costs are covered' }],
  };
  expect(buildSectionReviewEvidence('other-test', section)).toEqual({});
});

it('keeps a Test 1 trap supported by the audioscript even without a submitted distractor mapping', () => {
  const section = {
    audio_url: 'https://media.ieltsai.pro/listening/c21-t1/part-4.mp3',
    srt_content:
      '1\n00:06:48,700 --> 00:06:56,400\nA wild plant with yellow flowers.\n\n2\n00:06:57,300 --> 00:07:03,500\nIts roots cut open.',
  };
  const review = buildSectionReviewEvidence('39a67669-db5c-43f3-9d40-846ab35cb7d2', section);
  expect(review[39]).toMatchObject({
    trapPhrase: 'yellow flowers',
    answerPhrase: 'its roots cut open',
  });
  expect(review[40]).toBeUndefined();
});

it('finds the same-line contrast in a completed review from an older book', () => {
  const section = {
    audio_url: 'https://media.ieltsai.pro/listening/c10-t2/part-1.mp3',
    srt_content: [
      '55',
      '00:02:53,500 --> 00:02:58,700',
      "Actually, it's not for shopping today, which would be my normal reason, but to see the dentist.",
    ].join('\n'),
  };

  expect(buildSectionReviewEvidence('older-test', section)[5]).toMatchObject({
    trapPhrase: 'not for shopping today',
    answerPhrase: 'to see the dentist',
  });
  expect(
    buildSectionReviewEvidence('older-test', {
      ...section,
      srt_content: section.srt_content.replace('to see the dentist', 'for an appointment'),
    })[5]
  ).toBeUndefined();
});

it('shows the Romeo and Juliet trap only with the corrected IELTS 17 Test 2 timing', () => {
  const audio_url = 'https://media.ieltsai.pro/listening/c17-t2/part-3.mp3';
  const answerCue =
    'There are always disagreements and tension between teenagers and their parents.';
  const trapCue = 'More than the violence and the extreme emotions in the play.';
  const srt = (answerTime, trapTime) =>
    `66\n${answerTime}\nED: ${answerCue}\n\n68\n${trapTime}\nGEMMA: ${trapCue}`;
  const testId = '0af3c2b9-2fdb-4caa-8410-ddd08774b029';
  const repaired = srt('00:04:53,500 --> 00:05:02,000', '00:05:05,820 --> 00:05:10,620');
  const original = srt('00:03:58,699 --> 00:04:03,199', '00:04:06,999 --> 00:04:10,199');

  expect(
    buildSectionReviewEvidence(testId, { audio_url, srt_content: repaired })[28]
  ).toMatchObject({
    answerPhrase: 'disagreements and tension between teenagers and their parents',
    trapPhrase: 'the violence and the extreme emotions',
  });
  expect(
    buildSectionReviewEvidence(testId, { audio_url, srt_content: original })[28]
  ).toBeUndefined();
});
