import { useEffect, useRef } from 'react';
import useXPRewards from './useXPRewards';
import useDeepDive from './useDeepDive';
import useFinalEvaluation from './useFinalEvaluation';

const AUTOMATIC_FEEDBACK_WINDOW_MS = 7 * 24 * 3_600_000;

/** Answer feedback is written automatically for a marking from the last week. */
function isRecentMarking(generatedAt) {
  const marked = Date.parse(generatedAt || '');
  return Number.isFinite(marked) && Date.now() - marked <= AUTOMATIC_FEEDBACK_WINDOW_MS;
}

function useAutomaticAnswerFeedback({ sessionId, evaluation, savedConversation, feedback, mark }) {
  const requested = useRef(null);
  const marking = `${sessionId}:${evaluation?.generatedAt}`;
  useEffect(() => {
    const eligible = [
      sessionId,
      isRecentMarking(evaluation?.generatedAt),
      !feedback,
      evaluation?.assessmentStatus !== 'insufficient_evidence',
      requested.current !== marking,
    ].every(Boolean);
    if (!eligible) return;
    if (!Object.values(savedConversation || {}).some((part) => part?.length)) return;
    requested.current = marking;
    mark(savedConversation, true);
  }, [sessionId, evaluation, savedConversation, feedback, mark, marking]);
}

export default function useSpeakingEvaluation({
  testId,
  session,
  allParts,
  allPartsConversation,
  currentPartNumber,
  conversation,
  acousticMetricsRef,
  saveSessionProgress,
  isMountedRef,
  pendingTimersRef,
  setIsTestComplete,
  setShowUpgradeDialog,
  setProcessingStatus,
}) {
  const xpRewards = useXPRewards(pendingTimersRef);

  const deepDive = useDeepDive({ testId, session, allParts, isMountedRef });

  const evaluation = useFinalEvaluation({
    testId,
    session,
    allParts,
    allPartsConversation,
    currentPartNumber,
    conversation,
    acousticMetricsRef,
    saveSessionProgress,
    awardXP: xpRewards.awardXP,
    setIsTestComplete,
    setShowUpgradeDialog,
    setProcessingStatus,
  });

  const savedConversation =
    evaluation.savedConversation ||
    session?.content_data?.allPartsConversation ||
    allPartsConversation;
  useAutomaticAnswerFeedback({
    sessionId: session?.id,
    evaluation: evaluation.finalEvaluation,
    savedConversation,
    feedback: deepDive.detailedFeedback,
    mark: deepDive.fireDeepDive,
  });

  return {
    loadingMessage: evaluation.loadingMessage,
    finalEvaluation: evaluation.finalEvaluation,
    setFinalEvaluation: evaluation.setFinalEvaluation,
    isEvaluating: evaluation.isEvaluating,
    evaluationError: evaluation.evaluationError,
    setEvaluationError: evaluation.setEvaluationError,
    detailedFeedback: deepDive.detailedFeedback,
    isGeneratingDetailed: deepDive.isGeneratingDetailed,
    deepDiveError: deepDive.deepDiveError,
    showConfetti: xpRewards.showConfetti,
    setShowConfetti: xpRewards.setShowConfetti,
    showXPNotification: xpRewards.showXPNotification,
    setShowXPNotification: xpRewards.setShowXPNotification,
    earnedXP: xpRewards.earnedXP,
    requestFinalEvaluation: evaluation.requestFinalEvaluation,
    fireDeepDive: deepDive.fireDeepDive,
    languageGate: evaluation.languageGate,
    freshReport: evaluation.freshReport,
    savedConversation: evaluation.savedConversation,
  };
}
