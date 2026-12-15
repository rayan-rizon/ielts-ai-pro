import { describe, expect, it } from 'vitest';
import { buildPremiumAnalysis } from '@/components/results/test-results-modal/premiumAnalysis';
import { deriveResultStats } from '@/components/results/test-results-modal/resultStats';

// Shaped like the Listening pair in session 8244a51c: two picks scored, the
// other two stored as "(not selected)". Overview counted Q13-14 as skipped, Deep Analysis as wrong.
const response = (questionNumber, userAnswer, isCorrect) => ({
  questionId: `q-${questionNumber}`,
  questionNumber,
  type: 'multiple_choice',
  userAnswer,
  correctAnswer: 'B',
  isCorrect,
});
const testResults = {
  totalQuestions: 4,
  correctAnswers: 2,
  bandScore: 2,
  typeStats: { multiple_choice: { total: 4, correct: 2 } },
  responseDetails: [
    response(1, 'A. DECORATING', true),
    response(2, 'E. CHILDCARE', true),
    response(3, '(not selected)', false),
    response(4, '(not selected)', false),
  ],
};
testResults.answersMap = Object.fromEntries(
  testResults.responseDetails.map((entry) => [entry.questionId, entry])
);

describe('Deep Analysis on unpicked choices', () => {
  it('counts "(not selected)" as skipped, the same as the Overview tab', () => {
    const analysis = buildPremiumAnalysis({ testResults, testType: 'listening' });

    expect(analysis.errorBuckets).toMatchObject({ skipped: 2, otherWrong: 0 });
    expect(analysis.errorBuckets.skipped).toBe(deriveResultStats(testResults).skipped);
  });

  it('splits the lost marks of a question type into skipped, not incorrect', () => {
    const [entry] = buildPremiumAnalysis({ testResults, testType: 'listening' }).typeLosses;

    expect(entry).toMatchObject({ lost: 2, skipped: 2, incorrect: 0 });
  });
});
