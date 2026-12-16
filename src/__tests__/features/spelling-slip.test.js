import { describe, expect, it } from 'vitest';
import { spellingSlip } from '@/lib/spellingSlip';
import { buildPremiumAnalysis } from '@/components/results/test-results-modal/premiumAnalysis';
import { deriveBehaviour } from '@/components/results/test-results-modal/resultInsights';
import { bandDescriptor } from '@/components/results/test-results-modal/resultStats';
import { isGradedNearMiss } from '@/services/testMetricsService';

const kind = (user, correct) => spellingSlip(user, correct)?.kind ?? null;

describe('what counts as a spelling slip', () => {
  it.each([
    ['B', 'C'],
    ['f', 'a'],
    ['iv', 'v'],
    ['vii', 'viii'],
  ])('never a letter or numeral picked from a list: %s for %s', (user, correct) => {
    expect(spellingSlip(user, correct)).toBeNull();
  });

  it.each([
    ['5.95', '4.95'],
    ['7.30', '8.30'],
    ['1442', '1422'],
    ['130', '135'],
    ['3', '4'],
  ])('never a wrong number: %s for %s', (user, correct) => {
    expect(spellingSlip(user, correct)).toBeNull();
  });

  it.each([
    ['enviroment', 'environment'],
    ['questinnaire', 'questionnaire'],
    ['northen', 'northern'],
    ['trafic', 'traffic'],
    ['malon', 'melon'],
  ])('a misspelled word: %s for %s', (user, correct) => {
    expect(kind(user, correct)).toBe('letters');
  });

  it('names a missing or extra plural, and wrong spacing, for what they are', () => {
    expect(kind('video', 'videos')).toBe('plural');
    expect(kind('hairs', 'hair')).toBe('plural');
    expect(kind('box', 'boxes')).toBe('plural');
    expect(kind('hair dresser', 'hairdresser')).toBe('spacing');
    expect(kind('post box', 'postbox')).toBe('spacing');
  });

  it('compares with the closest accepted answer, not the whole key', () => {
    expect(spellingSlip('behaviuor', 'behaviour / behavior')).toMatchObject({
      kind: 'letters',
      correct: 'behaviour',
    });
    expect(kind('movment', '(animal) movement')).toBe('letters');
  });

  it('leaves out different words, blanks and tiny words', () => {
    for (const [user, correct] of [
      ['forest', 'trees'],
      ['', 'trees'],
      [null, 'trees'],
      ['in', 'on'],
      ['mad', 'mud'],
      ['trees', 'trees'],
    ])
      expect(spellingSlip(user, correct)).toBeNull();
  });
});

describe('the real Listening result that showed picked letters as spelling', () => {
  const response = (questionNumber, userAnswer, correctAnswer, type = 'flowchart') => ({
    questionId: `q${questionNumber}`,
    questionNumber,
    type,
    sectionIndex: 2,
    userAnswer,
    correctAnswer,
    isCorrect: userAnswer === correctAnswer,
  });
  const results = {
    totalQuestions: 5,
    correctAnswers: 1,
    bandScore: 2.5,
    typeStats: { flowchart: { total: 4, correct: 1 } },
    responseDetails: [
      response(27, 'B', 'C'),
      response(28, 'D', 'D'),
      response(29, 'C', 'F'),
      response(30, 'F', 'A'),
      response(31, 'farniture', 'furniture', 'gap_fill'),
    ],
    errorPatterns: { confidenceIndex: 50, unansweredCount: 20 },
  };
  const analysis = buildPremiumAnalysis({ testResults: results, testType: 'listening' });

  it('files the picked letters as wrong answers', () => {
    expect(analysis.errorBuckets).toMatchObject({ nearMiss: 1, otherWrong: 3, total: 4 });
  });

  it('keeps what was wrong about the spelling with the mistake', () => {
    expect(analysis.mistakes.find((item) => item.bucket === 'nearMiss')).toMatchObject({
      questionNumber: 31,
      slip: { kind: 'letters', correct: 'furniture' },
    });
  });

  it('gives no confidence score when answer changes were never recorded', () => {
    expect(deriveBehaviour(results, analysis.errorBuckets).confidence).toBeNull();
    expect(deriveBehaviour({ ...results, answerChangeCounts: {} }).confidence).toBe(50);
  });

  it('is judged the same way on the Analytics page', () => {
    const graded = (userAnswer, correctAnswer) =>
      isGradedNearMiss({ isCorrect: false, userAnswer, correctAnswer });
    expect(graded('vii', 'viii')).toBe(false);
    expect(graded('1442', '1422')).toBe(false);
    expect(graded('enviroment', 'environment')).toBe(true);
  });
});

describe('the band in plain words', () => {
  it('uses everyday words at every level', () => {
    expect([9, 8.5, 7, 6.5, 5, 4, 3, 2, 0].map(bandDescriptor)).toEqual([
      'Excellent',
      'Very good',
      'Good',
      'Fairly good',
      'Average',
      'Basic',
      'Very basic',
      'Beginner',
      'Beginner',
    ]);
  });
});
