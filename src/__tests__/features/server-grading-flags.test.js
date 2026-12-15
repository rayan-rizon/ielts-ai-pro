import { describe, expect, it } from 'vitest';
import { gradeSubmission } from '../../../supabase/functions/_shared/objective-scoring/submissionAnalysis.js';

const question = (n, type, correct_answer) => ({
  id: `q-${n}`,
  question_number: n,
  type,
  question_type: type,
  correct_answer,
  question_text: `Statement ${n}`,
});
const reading = {
  testData: { test_type: 'reading', sections: [] },
  questions: [
    question(1, 'true_false_not_given', 'TRUE'),
    question(2, 'true_false_not_given', 'FALSE'),
  ],
};
const listening = {
  testData: { test_type: 'listening', content: [] },
  questions: [
    { ...question(1, 'gap_fill', 'river'), section: 1 },
    { ...question(2, 'gap_fill', 'bridge'), section: 1 },
  ],
};
const flags = (result) =>
  Object.fromEntries((result.responseDetails || []).map((d) => [d.questionId, d.wasFlagged]));

describe('flags on server-graded results', () => {
  it('Reading marks the questions the learner flagged', () => {
    const result = gradeSubmission(reading, { 'q-1': 'TRUE' }, { flaggedQuestions: ['q-2'] });
    expect(flags(result)).toEqual({ 'q-1': false, 'q-2': true });
  });

  // Listening flags by answer key (a gap fill's blank is "<id>_0"), the same key
  // its graded answers use.
  it('Listening marks the answer keys the learner flagged', () => {
    const result = gradeSubmission(
      listening,
      { 'q-1_0': 'river' },
      { flaggedQuestions: ['q-2_0'] }
    );
    expect(flags(result)).toEqual({ 'q-1_0': false, 'q-2_0': true });
  });

  it('records "nothing flagged" when the learner sent an empty list', () => {
    const result = gradeSubmission(reading, { 'q-1': 'TRUE' }, { flaggedQuestions: [] });
    expect(flags(result)).toEqual({ 'q-1': false, 'q-2': false });
  });

  it('keeps flags unknown when an older client sends no list', () => {
    const result = gradeSubmission(reading, { 'q-1': 'TRUE' }, {});
    expect(flags(result)).toEqual({ 'q-1': null, 'q-2': null });
  });

  it('ignores a list that is not plain question ids', () => {
    const result = gradeSubmission(reading, {}, { flaggedQuestions: { 'q-1': true } });
    expect(flags(result)).toEqual({ 'q-1': null, 'q-2': null });
  });
});
