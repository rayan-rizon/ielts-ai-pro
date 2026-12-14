import { describe, expect, it } from 'vitest';
import {
  gradeSnapshot,
  prepareObjectiveSnapshot,
} from '../../../supabase/functions/_shared/objective-scoring/paired.js';
import { scoreQuestion } from '../../../supabase/functions/_shared/objective-scoring/reading.js';

const OPTIONS = [
  'A. decorating',
  'B. cleaning',
  'C. delivering meals',
  'D. shopping',
  'E. childcare',
];

// The Listening answer sheet submits the whole option line, e.g. "A. decorating".
function gradeListeningPair(correctAnswer, picks, options = OPTIONS) {
  const passage = {
    id: 'p',
    test_type: 'listening',
    is_active: true,
    content: JSON.stringify([{ section_number: 2, title: 'Part 2', question_groups: [] }]),
  };
  const rows = [
    {
      id: 'q11',
      section: 2,
      type: 'multiple_choice',
      question_number: 11,
      question_count: 2,
      allow_multiple: true,
      options,
      correct_answer: correctAnswer,
    },
  ];
  const result = gradeSnapshot(prepareObjectiveSnapshot(passage, rows), { q11: picks });
  return [0, 1].map((idx) => result.answersMap[`q11_option_${idx}`]);
}

describe('choice answer keys', () => {
  it.each([
    ['full option lines', '["A. decorating","E. childcare"]'],
    ['option text without the letter', '["decorating","childcare"]'],
    ['bare letters', '["A","E"]'],
  ])('marks both picks right when the key is stored as %s', (_label, key) => {
    const rows = gradeListeningPair(key, ['A. decorating', 'E. childcare']);
    expect(rows.map((row) => row.isCorrect)).toEqual([true, true]);
  });

  // The mobile app sends a pair as the option letters, e.g. ["E", "A"].
  it('marks letter picks from the mobile app against a full-line key, in either order', () => {
    const key = '["A. decorating","E. childcare"]';
    const forward = gradeListeningPair(key, ['A', 'E']);
    const reversed = gradeListeningPair(key, ['E', 'A']);
    expect(forward.map((row) => row.isCorrect)).toEqual([true, true]);
    expect(reversed.map((row) => row.isCorrect)).toEqual([true, true]);
    expect(gradeListeningPair(key, ['A', 'D']).map((row) => row.isCorrect)).toEqual([true, false]);
  });

  it('never gives a mark for a letter that is not one of the options', () => {
    const rows = gradeListeningPair('["A","E"]', ['F', 'Z']);
    expect(rows.map((row) => row.isCorrect)).toEqual([false, false]);
  });

  it('accepts the two picks in either order', () => {
    const key = '["C. delivering meals","E. childcare"]';
    const forward = gradeListeningPair(key, ['C. delivering meals', 'E. childcare']);
    const reversed = gradeListeningPair(key, ['E. childcare', 'C. delivering meals']);
    expect(forward.map((row) => row.isCorrect)).toEqual([true, true]);
    expect(reversed.map((row) => row.isCorrect)).toEqual([true, true]);
  });

  it('gives one mark for one right pick and shows the wrong one', () => {
    const rows = gradeListeningPair('["decorating","childcare"]', ['A. decorating', 'D. shopping']);
    expect(rows.map((row) => row.isCorrect)).toEqual([true, false]);
    expect(rows[0].userAnswer).toBe('A. DECORATING');
    expect(rows[1]).toMatchObject({ userAnswer: 'D. SHOPPING', correctAnswer: 'E. CHILDCARE' });
  });

  it('never marks the same option twice', () => {
    const rows = gradeListeningPair('["A","E"]', ['A. decorating', 'A. decorating']);
    expect(rows.map((row) => row.isCorrect)).toEqual([true, false]);
  });

  it('leaves an unanswered pair as not selected', () => {
    const rows = gradeListeningPair('["A","E"]', []);
    expect(rows.map((row) => [row.isCorrect, row.userAnswer])).toEqual([
      [false, '(not selected)'],
      [false, '(not selected)'],
    ]);
  });

  it('reads an option line that has stray spaces around its letter', () => {
    const options = ['A. team', 'B.  having a sense of purpose', ' D. time management'];
    const rows = gradeListeningPair(
      '[" having a sense of purpose","time management"]',
      ['B.  having a sense of purpose', ' D. time management'],
      options
    );
    expect(rows.map((row) => row.isCorrect)).toEqual([true, true]);
  });

  it('marks a single Reading choice stored as a bare letter', () => {
    const q = {
      id: 'q40',
      type: 'multiple_choice',
      question_number: 40,
      options: ['A. Some insights', 'B. Recent studies', 'C. A comparison', 'D. How research'],
      correct_answer: 'A',
    };
    expect(scoreQuestion(q, { q40: 'A. Some insights' })).toMatchObject({ correct: 1 });
    expect(scoreQuestion(q, { q40: 'B. Recent studies' })).toMatchObject({ correct: 0 });
  });

  it('marks a Reading pair stored as option text in either order', () => {
    const q = {
      id: 'q',
      type: 'multiple_choice',
      question_number: 21,
      question_count: 2,
      allow_multiple: true,
      options: OPTIONS,
      correct_answer: '["decorating","childcare"]',
    };
    expect(scoreQuestion(q, { q: ['E. childcare', 'A. decorating'] })).toMatchObject({
      correct: 2,
      total: 2,
    });
  });
});
