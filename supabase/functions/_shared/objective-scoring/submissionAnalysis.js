import { gradeSnapshot } from './paired.js';
import { ANALYSIS_SCHEMA_VERSION } from './resultEvidence.js';
import { calculateErrorPatterns, calculatePassageProficiency } from './testMetrics.ts';

const changeTotal = (counts) =>
  Object.values(counts || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);

/**
 * The analytics a finished test stores beside its score, worked out the way
 * the browser works them out when it grades a test itself.
 */
export function submissionAnalysis(testType, result, answers, metadata) {
  if (testType !== 'reading') {
    return {
      analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
      errorPatterns: result.errorPatterns || {},
    };
  }
  const counts = metadata?.answerChangeCounts || {};
  const errorPatterns = calculateErrorPatterns(
    answers || {},
    result.correctAnswersMap,
    result.totalQuestions,
    result.typeStats || {},
    counts
  );
  return {
    analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
    errorPatterns,
    passageProficiency: calculatePassageProficiency(result.sectionStats || []),
    changedAnswersCount: errorPatterns.changedAnswers || 0,
    totalAnswerChanges: changeTotal(counts),
  };
}

/**
 * The question ids the learner flagged, or null when the client sent no list
 * (older apps), so "not recorded" stays distinct from "nothing flagged".
 */
function flaggedList(metadata) {
  const list = metadata?.flaggedQuestions;
  if (!Array.isArray(list) || list.length > 400) return null;
  return list.every((id) => typeof id === 'string' || typeof id === 'number') ? list : null;
}

/** The result a submitted attempt stores: its grade with the analytics beside it. */
export function gradeSubmission(snapshot, answers, metadata) {
  const result = gradeSnapshot(snapshot, answers, flaggedList(metadata));
  const testType = snapshot.testData.test_type;
  return { ...result, ...submissionAnalysis(testType, result, answers, metadata) };
}
