import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import QuestionGroupCard from '@/features/testing/listening/components/ListeningTest/components/QuestionGroupCard';

import SyncedTranscript from '@/features/testing/listening/components/ListeningTest/components/SyncedTranscript';

const testId = '39a67669-db5c-43f3-9d40-846ab35cb7d2';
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
  testId,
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
      expect(within(panel).getByText(/catering is unlikely/i)).toBeVisible();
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
    render(<QuestionGroupCard {...props} testId="other-test" isFinished />);
    expect(screen.queryByRole('button', { name: /listening trap/i })).toBeNull();
  });

  it('shows answer evidence for a blank response without attributing a trap', () => {
    render(
      <QuestionGroupCard
        {...props}
        correctAnswersMap={{ q11: { ...review, userAnswer: '' } }}
        isFinished
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Answer evidence for Question 11' }));
    const panel = screen.getByRole('region', { name: 'Answer evidence for Question 11' });
    expect(within(panel).queryByText(/the speaker mentions food/i)).toBeNull();
    expect(within(panel).getByText(/transport costs/i)).toBeVisible();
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

it('shows evidence for every scored blank in a grouped question', () => {
  const gap = {
    id: 'rubber',
    type: 'gap_fill',
    _displayStartNumber: 31,
    _displayEndNumber: 40,
    gap_fill: { text: Array(10).fill('[gap]').join(' ') },
  };
  const keys = [
    'metal',
    'slow',
    'demand',
    'equator',
    'recycle',
    'fungus',
    'weather',
    'strong',
    'roots',
    'soil',
  ];
  const correctAnswersMap = Object.fromEntries(
    keys.map((correctAnswer, index) => [
      'rubber_' + index,
      { questionNumber: 31 + index, correctAnswer, userAnswer: '' },
    ])
  );
  render(
    <QuestionGroupCard
      {...props}
      group={{ questions: [gap] }}
      correctAnswersMap={correctAnswersMap}
      isFinished
    />
  );
  expect(screen.getAllByRole('button', { name: /answer evidence for question/i })).toHaveLength(10);
  fireEvent.click(screen.getByRole('button', { name: 'Answer evidence for Question 40' }));
  const panel = screen.getByRole('region', { name: 'Answer evidence for Question 40' });
  expect(within(panel).getByRole('heading', { name: /does not require good/i })).toBeVisible();
  expect(within(panel).getByText('rich soil')).toBeVisible();
  expect(within(panel).queryByText('Listen for the trap')).toBeNull();
});
