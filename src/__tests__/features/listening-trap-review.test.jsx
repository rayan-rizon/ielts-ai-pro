import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import QuestionGroupCard from '@/features/testing/listening/components/ListeningTest/components/QuestionGroupCard';

import SyncedTranscript from '@/features/testing/listening/components/ListeningTest/components/SyncedTranscript';

import { buildSectionReviewEvidence } from '@/features/testing/listening/components/ListeningTest/utils/catalogListeningEvidence';

import { cambridge21Test1Evidence } from '@/features/testing/listening/components/ListeningTest/utils/cambridge21Test1Evidence';

const audioUrl = 'https://media.ieltsai.pro/listening/c21-t1/part-2.mp3';
const question = {
  id: 'q11',
  type: 'multiple_choice',
  _displayStartNumber: 11,
  _displayEndNumber: 11,
  question_text: 'What should trainees always expect to get?',
  options: ['A. travel expenses', 'B. a minimum wage', 'C. meals'],
  correct_answer: 'A. travel expenses',
};
const review = {
  questionNumber: '11',
  userAnswer: 'C. meals',
  correctAnswer: 'A. travel expenses',
  isCorrect: false,
};
const props = {
  group: { questions: [question] },
  answers: { q11: review.userAnswer },
  correctAnswersMap: { q11: review },
  flaggedQuestions: new Set(),
  reviewEvidence: cambridge21Test1Evidence,
  audioUrl,
};

describe('Listening Trap pilot review', () => {
  it('explains the selected distractor after submission and replays its bounded evidence', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    try {
      const onEvidenceReplay = vi.fn();
      render(<QuestionGroupCard {...props} onEvidenceReplay={onEvidenceReplay} isFinished />);
      fireEvent.click(screen.getByRole('button', { name: 'Listening trap for Question 11' }));
      const panel = screen.getByRole('region', { name: 'Listening trap for Question 11' });
      expect(within(panel).getByRole('heading', { name: question.question_text })).toBeVisible();
      expect(within(panel).getByText('very unlikely to be any catering').tagName).toBe('MARK');
      expect(within(panel).getByText(/travel expenses covered/i)).toBeVisible();
      fireEvent.click(within(panel).getByRole('button', { name: /play audio evidence/i }));
      const audio = panel.querySelector('audio');
      expect(audio.getAttribute('src')).toBe(audioUrl + '#t=105,127');
      expect(play).toHaveBeenCalledOnce();
      expect(onEvidenceReplay).toHaveBeenCalledWith(
        expect.objectContaining({
          number: 11,
          clip: [105, 127],
          trapPhrase: 'very unlikely to be any catering',
        }),
        audio
      );
      audio.currentTime = 127;
      fireEvent.timeUpdate(audio);
      expect(pause).toHaveBeenCalledOnce();
    } finally {
      play.mockRestore();
      pause.mockRestore();
    }
  });

  it('keeps the explanation hidden until submission', () => {
    render(<QuestionGroupCard {...props} isFinished={false} />);
    expect(screen.queryByRole('button', { name: /listening trap/i })).toBeNull();
  });

  it('keeps the ordinary review for other tests', () => {
    render(<QuestionGroupCard {...props} reviewEvidence={{}} isFinished />);
    expect(screen.queryByRole('button', { name: /listening trap/i })).toBeNull();
  });

  it.each([
    ['', false],
    ['A. travel expenses', true],
    ['lunch allowance', false],
  ])('shows the transcript trap independently of the response %j', (userAnswer, isCorrect) => {
    render(
      <QuestionGroupCard
        {...props}
        correctAnswersMap={{ q11: { ...review, userAnswer, isCorrect } }}
        isFinished
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Listening trap for Question 11' }));
    const panel = screen.getByRole('region', { name: 'Listening trap for Question 11' });
    expect(within(panel).getByText('very unlikely to be any catering')).toBeVisible();
    expect(within(panel).getByText('A. travel expenses')).toBeVisible();
    expect(within(panel).queryByText('Your answer')).toBeNull();
  });
});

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

it('does not turn an ordinary transcript highlight into a trap card', () => {
  const section = {
    audio_url: audioUrl,
    srt_content: '1\n00:01:57,000 --> 00:02:04,000\nYour transport costs are covered.',
    transcript_highlights: [{ question_number: 11, phrase: 'transport costs are covered' }],
  };
  render(
    <QuestionGroupCard
      {...props}
      reviewEvidence={buildSectionReviewEvidence('other-test', section, props.correctAnswersMap)}
      isFinished
    />
  );
  expect(screen.queryByRole('button', { name: /answer evidence|listening trap/i })).toBeNull();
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
