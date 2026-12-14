import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ListeningTestSheet from '@/features/testing/listening/components/ListeningTestSheet';
import {
  gradeSnapshot,
  prepareObjectiveSnapshot,
} from '../../../supabase/functions/_shared/objective-scoring/paired.js';

const pair = (id, number, options, correct) => ({
  id,
  section: 2,
  type: 'multiple_choice',
  question_number: number,
  question_count: 2,
  allow_multiple: true,
  options,
  correct_answer: correct,
});

const snapshot = prepareObjectiveSnapshot(
  {
    id: 'p',
    test_type: 'listening',
    is_active: true,
    content: JSON.stringify([{ section_number: 2, title: 'Part 2', question_groups: [] }]),
  },
  [
    pair(
      'q11',
      11,
      ['A. decorating', 'B. cleaning', 'C. delivering meals', 'D. shopping', 'E. childcare'],
      '["decorating","childcare"]'
    ),
    pair(
      'q13',
      13,
      ['A. a team', 'B. a sense of purpose', 'C. luck', 'D. time', 'E. employment'],
      '["B","E"]'
    ),
  ]
);

function renderSheet(answers) {
  const result = gradeSnapshot(snapshot, answers);
  render(
    <ListeningTestSheet
      showAnswerSheet
      setShowAnswerSheet={vi.fn()}
      activePart={0}
      displaySections={snapshot.testData.content}
      questionsWithComputedNumbers={snapshot.questions}
      answers={answers}
      handleAnswerChange={vi.fn()}
      isFinished
      correctAnswersMap={result.answersMap}
      solvedCount={0}
      isMobile={false}
    />
  );
}

// The fixture holds only these two pairs, so the sheet numbers them 1-4.
const row = (number) =>
  screen.getByText(String(number), { selector: 'span' }).closest('div.rounded-lg');

describe('Listening answer sheet for a pair of picks', () => {
  it('shows an untouched pair as Not Answered, not as a wrong pick', () => {
    renderSheet({ q11: ['A. decorating', 'D. shopping'] });

    expect(within(row(1)).getByText('A. DECORATING')).toBeInTheDocument();
    expect(within(row(2)).getByText('D. SHOPPING')).toBeInTheDocument();
    for (const number of [3, 4]) {
      expect(within(row(number)).getByText('Not Answered')).toBeInTheDocument();
      expect(within(row(number)).queryByText('(not selected)')).not.toBeInTheDocument();
    }
    expect(screen.queryByText('(not selected)')).not.toBeInTheDocument();
  });

  it('marks both picks right in either order', () => {
    renderSheet({ q11: ['E. childcare', 'A. decorating'] });
    expect(row(1).className).toContain('answer-correct');
    expect(row(2).className).toContain('answer-correct');
  });
});
