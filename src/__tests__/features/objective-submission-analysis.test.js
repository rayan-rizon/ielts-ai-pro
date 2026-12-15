import { describe, expect, it } from 'vitest';
import { submissionAnalysis } from '../../../supabase/functions/_shared/objective-scoring/submissionAnalysis.js';
import { calculateErrorPatterns, calculatePassageProficiency } from '@/services/testMetricsService';

// What the browser stores today when it grades a test itself. A server-graded
// test must store the same analytics, or analytics skip it.
const readingResult = {
  totalQuestions: 3,
  correctAnswersMap: {
    q1: { questionNumber: 1, userAnswer: 'river', correctAnswer: 'rivers', isCorrect: false },
    q2: { questionNumber: 2, userAnswer: 'TRUE', correctAnswer: 'TRUE', isCorrect: true },
    q3: { questionNumber: 3, userAnswer: '', correctAnswer: 'B', isCorrect: null },
  },
  typeStats: {
    sentence_completion: { correct: 0, total: 1 },
    true_false: { correct: 1, total: 2 },
  },
  sectionStats: [
    { title: 'Passage 1', correct: 1, total: 2, percentage: 50 },
    { title: 'Passage 2', correct: 0, total: 1, percentage: 0 },
  ],
};
const answers = { q1: 'river', q2: 'TRUE' };
const metadata = { answerChangeCounts: { q1: 2, q2: 1 } };

describe('server-side submission analysis', () => {
  it('stores the same Reading analytics the browser stores', () => {
    const analysis = submissionAnalysis('reading', readingResult, answers, metadata);
    const errorPatterns = calculateErrorPatterns(
      answers,
      readingResult.correctAnswersMap,
      readingResult.totalQuestions,
      readingResult.typeStats,
      metadata.answerChangeCounts
    );
    expect(analysis).toEqual({
      analysisSchemaVersion: 2,
      errorPatterns,
      passageProficiency: calculatePassageProficiency(readingResult.sectionStats),
      changedAnswersCount: errorPatterns.changedAnswers,
      totalAnswerChanges: 3,
    });
    expect(errorPatterns.nearMissCount).toBe(1);
  });

  it('keeps the Listening grader’s own error patterns, as the browser does', () => {
    const listeningResult = { errorPatterns: { nearMissCount: 2, unansweredCount: 5 } };
    expect(submissionAnalysis('listening', listeningResult, answers, metadata)).toEqual({
      analysisSchemaVersion: 2,
      errorPatterns: { nearMissCount: 2, unansweredCount: 5 },
    });
  });

  it('works when the client sends no change counts', () => {
    const analysis = submissionAnalysis('reading', readingResult, answers, undefined);
    expect(analysis.totalAnswerChanges).toBe(0);
    expect(analysis.errorPatterns.confidenceIndex).toBeGreaterThan(0);
  });
});

describe('gradeSubmission', () => {
  it('returns the graded result with its analytics attached', async () => {
    const { gradeSubmission } =
      await import('../../../supabase/functions/_shared/objective-scoring/submissionAnalysis.js');
    const { prepareObjectiveSnapshot, gradeSnapshot } =
      await import('../../../supabase/functions/_shared/objective-scoring/paired.js');
    const snapshot = prepareObjectiveSnapshot(
      {
        id: 'p',
        test_type: 'listening',
        is_active: true,
        content: JSON.stringify([{ section_number: 1, title: 'Part 1', question_groups: [] }]),
      },
      [{ id: 'q1', section: 1, type: 'short_answer', question_number: 1, correct_answer: 'Leeds' }]
    );
    const answersGiven = { q1: 'leeds' };
    const graded = gradeSubmission(snapshot, answersGiven, {});
    const plain = gradeSnapshot(snapshot, answersGiven);
    expect(graded).toMatchObject({ bandScore: plain.bandScore, correctAnswers: 1 });
    expect(graded.analysisSchemaVersion).toBe(2);
    expect(graded.errorPatterns).toEqual(plain.errorPatterns);
  });
});
