import { describe, expect, it } from 'vitest';
import {
  deriveAnswerFacts,
  deriveAnswerMap,
  deriveBandHistory,
  deriveBandLadder,
  describePace,
  describeSectionLosses,
  hasTooFewAnswers,
  worstSection,
} from '@/components/results/test-results-modal/resultOverview';
import { deriveResultStats } from '@/components/results/test-results-modal/resultStats';
import { buildPremiumAnalysis } from '@/components/results/test-results-modal/premiumAnalysis';

const detail = (n, extra = {}) => ({
  questionId: `q${n}`,
  questionNumber: n,
  type: 'gap_fill',
  sectionIndex: n <= 2 ? 0 : 1,
  userAnswer: 'x',
  isCorrect: true,
  wasFlagged: false,
  ...extra,
});
const result = {
  bandScore: 5,
  totalQuestions: 4,
  correctAnswers: 2,
  sectionStats: [
    { title: 'The saiga', total: 2, correct: 1 },
    { title: 'Deep-sea mining', total: 2, correct: 1 },
  ],
  typeStats: { gap_fill: { total: 4, correct: 2 } },
  responseDetails: [
    detail(1),
    detail(2, { isCorrect: false, wasFlagged: true }),
    detail(3),
    detail(4, { isCorrect: null, userAnswer: '' }),
  ],
  correctAnswersMap: {
    q1: { questionNumber: 1, userAnswer: 'x', isCorrect: true },
    q2: { questionNumber: 2, userAnswer: 'x', isCorrect: false },
    q3: { questionNumber: 3, userAnswer: 'x', isCorrect: true },
    q4: { questionNumber: 4, userAnswer: '', isCorrect: null },
  },
  answerChangeCounts: { q2: 3 },
};

describe('answer map', () => {
  it('groups questions by passage, with what is known about each', () => {
    const { groups } = deriveAnswerMap(result, 'reading');
    expect(groups.map((g) => [g.label, g.correct, g.total, g.questions.length])).toEqual([
      ['Passage 1', 1, 2, 2],
      ['Passage 2', 1, 2, 2],
    ]);
    expect(groups[0].questions[1]).toMatchObject({
      qNum: 2,
      status: 'wrong',
      type: 'gap_fill',
      typeLabel: 'Gap Fill',
      changes: 3,
      flagged: true,
      sectionLabel: 'Passage 1',
    });
    expect(groups[1].questions[1]).toMatchObject({ status: 'skipped', changes: 0, flagged: false });
  });

  it('says Part in Listening and never claims answer changes were tracked there', () => {
    const { groups, questions } = deriveAnswerMap(
      { ...result, answerChangeCounts: {} },
      'listening'
    );
    expect(groups[0].label).toBe('Part 1');
    expect(questions.every((q) => q.changes === null)).toBe(true);
  });

  it('keeps flags and changes unknown when the result never stored them', () => {
    const old = {
      ...result,
      answerChangeCounts: undefined,
      responseDetails: result.responseDetails.map((d) => ({ ...d, wasFlagged: null })),
    };
    const { questions } = deriveAnswerMap(old, 'reading');
    expect(questions[0]).toMatchObject({ flagged: null, changes: null });
  });

  it('shows one plain group when an older result has no question details', () => {
    const { groups } = deriveAnswerMap({ ...result, responseDetails: undefined }, 'reading');
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ label: 'All questions', total: 4, correct: 2 });
    expect(groups[0].questions[1]).toMatchObject({ status: 'wrong', type: null, typeLabel: null });
  });
});

describe('answer facts', () => {
  const facts = ([correct, wrong, skipped], seconds, type = 'reading') =>
    deriveAnswerFacts({ correct, wrong, skipped, total: correct + wrong + skipped }, seconds, type);

  it('reads the real Reading attempt: 39 answered, 69% right, 1m 26s each', () => {
    expect(facts([27, 12, 1], 3435)).toEqual({
      answered: 39,
      total: 40,
      accuracyWhenAnswered: 69,
      seconds: 3435,
      averageSeconds: 86,
    });
  });

  it('gives no average when the time is unknown, the audio sets the pace, or few were answered', () => {
    expect(facts([27, 12, 1], null)).toMatchObject({ seconds: null, averageSeconds: null });
    expect(facts([27, 12, 1], 1962, 'listening').averageSeconds).toBeNull();
    expect(facts([2, 0, 38], 1044).averageSeconds).toBeNull();
  });

  it('does not divide by zero when nothing was answered', () => {
    expect(facts([0, 0, 40], 60).accuracyWhenAnswered).toBeNull();
  });

  it('calls a paper too thin to read habits from when under a quarter was answered', () => {
    expect(hasTooFewAnswers({ total: 40, skipped: 31 })).toBe(true);
    expect(hasTooFewAnswers({ total: 40, skipped: 30 })).toBe(false);
    expect(hasTooFewAnswers({ total: 0, skipped: 0 })).toBe(false);
  });
});

describe('band ladder', () => {
  const ladder = (bandScore, correctAnswers, testType, target) =>
    deriveBandLadder({ bandScore, correctAnswers, totalQuestions: 40 }, testType, target);

  it('lists the next three bands from the module’s own table', () => {
    expect(ladder(6.5, 27, 'reading')).toEqual([
      { band: 7, need: 30, more: 3, isTarget: false },
      { band: 7.5, need: 33, more: 6, isTarget: false },
      { band: 8, need: 35, more: 8, isTarget: false },
    ]);
    expect(ladder(7, 30, 'listening')[0]).toMatchObject({ band: 7.5, need: 32, more: 2 });
  });

  it('always shows the learner’s target, even when it is far away', () => {
    expect(ladder(2, 2, 'listening', 7).map((r) => [r.band, r.more, r.isTarget])).toEqual([
      [2.5, 2, false],
      [3, 4, false],
      [7, 28, true],
    ]);
    expect(ladder(6.5, 27, 'reading', 7)[0].isTarget).toBe(true);
  });

  it('ignores a target already reached and is empty at band 9', () => {
    expect(ladder(6.5, 27, 'reading', 6).some((r) => r.isTarget)).toBe(false);
    expect(ladder(9, 40, 'reading', 9)).toEqual([]);
  });

  it('scales to papers that are not 40 questions', () => {
    const rows = deriveBandLadder(
      { bandScore: 6.5, correctAnswers: 14, totalQuestions: 20 },
      'reading'
    );
    expect(rows[0]).toMatchObject({ band: 7, need: 15, more: 1 });
  });
});

describe('band history', () => {
  it('compares with the last attempt and the best of the window', () => {
    const scores = [{ score: 6.5 }, { score: 5.5 }, { score: 5 }, { score: 6 }];
    expect(deriveBandHistory(6.5, scores)).toEqual({
      previous: 6.5,
      change: 0,
      best: 6.5,
      count: 5,
    });
    expect(deriveBandHistory(2, [{ score: 0 }, { score: 1 }])).toMatchObject({
      previous: 0,
      change: 2,
      best: 2,
    });
  });

  it('is null for a first attempt', () => {
    expect(deriveBandHistory(6, [])).toBeNull();
  });
});

describe('plain-language readings', () => {
  const sections = (...lost) =>
    lost.map((n, i) => ({ shortLabel: `Part ${i + 1}`, lost: n, total: 10 }));

  it('names every part that ties for most marks lost', () => {
    expect(describeSectionLosses(sections(10, 8, 10, 10), 'listening')).toBe(
      'Parts 1, 3 and 4 each lost 10 marks.'
    );
    expect(describeSectionLosses(sections(1, 4, 2, 0), 'listening')).toBe(
      'Part 2 cost the most, at 4 of 7 lost marks.'
    );
    expect(describeSectionLosses(sections(3, 3), 'reading')).toBe(
      'Both passages lost 3 marks each.'
    );
    expect(describeSectionLosses(sections(0, 0), 'listening')).toBe('No marks lost.');
  });

  it('says which passage ran over, only when time was recorded', () => {
    const flow = (...seconds) => ({
      hasTiming: seconds.some(Boolean),
      sections: seconds.map((s, i) => ({
        shortLabel: `Passage ${i + 1}`,
        seconds: s,
        overBudgetSeconds: s === null ? null : s - 1200,
      })),
    });
    expect(describePace(flow(1097, 1522, 816))).toBe(
      'Passage 2 ran 5m 22s over its 20-minute share.'
    );
    expect(describePace(flow(900, 1000, 800))).toBe(
      'Every timed passage stayed within 20 minutes.'
    );
    expect(describePace(flow(null, null, null))).toBeNull();
  });
});

describe('full mistake list', () => {
  it('keeps every lost question for the filters while the plan still reviews five', () => {
    const details = Array.from({ length: 8 }, (_, i) => detail(i + 1, { isCorrect: false }));
    const analysis = buildPremiumAnalysis({
      testResults: {
        ...result,
        totalQuestions: 8,
        correctAnswers: 0,
        answerChangeCounts: { q7: 1 },
        typeStats: { gap_fill: { total: 8, correct: 0 } },
        responseDetails: details,
      },
    });
    expect(analysis.mistakes).toHaveLength(8);
    expect(analysis.mistakes[0]).toMatchObject({ questionNumber: 7, bucket: 'changedWrong' });
    expect(analysis.mistakeQueue).toEqual(analysis.mistakes.slice(0, 5));
    expect(analysis.plan[0].title).toBe('Review 5 priority mistakes');
  });

  it('agrees with the overview counts', () => {
    const stats = deriveResultStats(result);
    const buckets = buildPremiumAnalysis({ testResults: result }).errorBuckets;
    expect(buckets.skipped).toBe(stats.skipped);
    expect(buckets.total).toBe(stats.wrong + stats.skipped);
  });
});

describe('where a question type lost most', () => {
  it('names one section only when it clearly lost the most', () => {
    expect(worstSection([0, 4, 0], 'reading')).toBe('Passage 2');
    expect(worstSection([10, 0, 6, 10], 'listening')).toBeNull();
    expect(worstSection(null, 'reading')).toBeNull();
  });
});
