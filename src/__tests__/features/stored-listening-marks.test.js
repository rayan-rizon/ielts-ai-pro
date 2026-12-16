import { describe, expect, it } from 'vitest';
import { withStoredMarks } from '@/components/results/test-results-modal/resultStats';
import { calculateListeningTestResults } from '../../../supabase/functions/_shared/objective-scoring/listening.js';

const gap = (id, number, section, answer) => ({
  id,
  type: 'gap_fill',
  question_number: number,
  section,
  _displayStartNumber: number,
  _displaySize: 1,
  correct_answer: answer,
  gap_fill: { text_with_gaps: '___', answers: { 0: answer } },
});
const sections = [
  { title: 'Part 1', section_number: 1 },
  { title: 'Part 2', section_number: 2 },
];
// Marked again with today's key: "vegetarian" is right, though it was not then.
const remarked = () =>
  calculateListeningTestResults(
    [gap('a', 1, 1, 'vegetarian'), gap('b', 2, 2, 'river'), gap('c', 3, 2, 'stone')],
    { a_0: 'vegetarian', b_0: 'river' },
    sections
  );
const mark = (questionNumber, isCorrect, userAnswer = '') => ({
  questionNumber,
  isCorrect,
  userAnswer,
});
const sessionWith = (marks, score = 5) => ({
  score,
  content_data: {
    correctAnswers: Object.values(marks).filter((entry) => entry.isCorrect).length,
    correctAnswersMap: marks,
    // A quarter of old rows hold a breakdown that never matched the score.
    sectionStats: [{ title: 'Part 1', correct: 0, total: 3 }],
    typeStats: { gap_fill: { correct: 0, total: 3 } },
  },
});
const asMarked = sessionWith({ a_0: mark(1, false), b_0: mark(2, true), c_0: mark(3, false) });

describe('a reopened Listening result after an answer key is corrected', () => {
  it('marks the answer right today, which is what would have moved the score', () => {
    expect(remarked()).toMatchObject({ correctAnswers: 2 });
  });

  it('keeps the band and score the student was given', () => {
    const kept = withStoredMarks(remarked(), asMarked);
    expect(kept).toMatchObject({ bandScore: 5, correctAnswers: 1, percentage: 33 });
  });

  it('keeps each question as it was marked, with the corrected answer beside it', () => {
    const kept = withStoredMarks(remarked(), asMarked);
    expect(kept.answersMap.a_0).toMatchObject({ isCorrect: false, correctAnswer: 'vegetarian' });
    expect(kept.responseDetails.map((detail) => detail.isCorrect)).toEqual([false, true, false]);
  });

  it('makes the part and type totals follow those marks, not the saved ones', () => {
    const kept = withStoredMarks(remarked(), asMarked);
    expect(
      kept.sectionStats.map(({ correct, total, percentage }) => [correct, total, percentage])
    ).toEqual([
      [0, 1, 0],
      [1, 2, 50],
    ]);
    expect(kept.typeStats.gap_fill).toEqual({ correct: 1, total: 3 });
  });

  it('keeps the blank count', () => {
    expect(withStoredMarks(remarked(), asMarked).errorPatterns.unansweredCount).toBe(1);
  });

  it('finds the marks and answers by number when the questions were made again later', () => {
    // The answers are saved under the old question ids, so today's marking sees blanks.
    const blank = calculateListeningTestResults(
      [gap('x', 1, 1, 'vegetarian'), gap('y', 2, 2, 'river'), gap('z', 3, 2, 'stone')],
      { a_0: 'vegetarian', b_0: 'river' },
      sections
    );
    expect(blank).toMatchObject({ correctAnswers: 0 });
    const saved = sessionWith({
      a_0: mark(1, true, 'vegetarian'),
      b_0: mark(2, true, 'river'),
      c_0: mark(3, false),
    });
    const kept = withStoredMarks(blank, saved);
    expect(kept).toMatchObject({ bandScore: 5, correctAnswers: 2, percentage: 67 });
    expect(kept.answersMap.x_0).toMatchObject({ isCorrect: true, userAnswer: 'vegetarian' });
    expect(kept.responseDetails[1]).toMatchObject({ isCorrect: true, userAnswer: 'river' });
    expect(kept.sectionStats.map((stats) => stats.correct)).toEqual([1, 1]);
    expect(kept.errorPatterns.unansweredCount).toBe(1);
  });

  it('does not change the result it was given', () => {
    const results = remarked();
    withStoredMarks(results, asMarked);
    expect(results).toEqual(remarked());
  });

  it('keeps a band of 0', () => {
    const none = sessionWith({ a_0: mark(1, false), b_0: mark(2, false), c_0: mark(3, false) }, 0);
    expect(withStoredMarks(remarked(), none)).toMatchObject({ bandScore: 0, correctAnswers: 0 });
  });

  it('uses the new marks when the session saved none', () => {
    const results = remarked();
    expect(withStoredMarks(results, { score: null, content_data: null })).toBe(results);
    expect(withStoredMarks(results, { score: 6, content_data: {} })).toBe(results);
  });
});
