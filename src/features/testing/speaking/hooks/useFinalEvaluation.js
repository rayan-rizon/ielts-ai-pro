import { useSpeakingEvaluationLanguage } from './useSpeakingEvaluationLanguage';
import { useCallback, useEffect, useState } from 'react';

import { callEdgeFunction } from '@/utils/api';

import {
  buildAverageSpeakingEvaluation,
  buildLegacySpeakingEvaluation,
  buildPartContexts,
} from '../utils/speakingTestUtils';
import {
  claimSpeakingEvaluation,
  getConversationsToEvaluate,
  handleEvaluationSuccess,
  handleQuotaOrRateLimit,
  handleGenericEvaluationError,
  isQuotaOrRateLimitError,
  persistSpeakingEvaluationFailure,
  getSavedSpeakingEvaluation,
  releaseDeferredEvaluation,
} from './speakingEvaluationHelpers';

async function fetchEvaluation({
  testId,
  session,
  conversationsToEvaluate,
  acousticMetricsRef,
  allParts,
}) {
  return callEdgeFunction('evaluateSpeakingTest', {
    testId,
    speakingSessionId: session?.id,
    allPartsConversation: conversationsToEvaluate,
    allPartsPronunciation: acousticMetricsRef.current,
    partContexts: buildPartContexts(allParts),
  });
}

async function handleFailedResponse({
  response,
  session,
  conversationsToEvaluate,
  setEvaluationError,
}) {
  console.warn('Evaluation returned success:false:', response);
  setEvaluationError(response.message || 'AI evaluation could not be processed. Please retry.');
  await persistSpeakingEvaluationFailure({
    session,
    conversationsToEvaluate,
    failure: {
      code: response.error || 'unsuccessful_response',
      occurredAt: new Date().toISOString(),
    },
  });
}

async function handleEvaluationCatchError({ evalError, ctx }) {
  console.error('Error getting final evaluation:', evalError);

  if (isQuotaOrRateLimitError(evalError)) {
    handleQuotaOrRateLimit({
      evalError,
      setEvaluationError: ctx.setEvaluationError,
      setShowUpgradeDialog: ctx.setShowUpgradeDialog,
      setIsTestComplete: ctx.setIsTestComplete,
    });
    await releaseDeferredEvaluation(ctx.session);
    return;
  }

  return handleGenericEvaluationError({
    evalError,
    session: ctx.session,
    conversationsToEvaluate: ctx.conversationsToEvaluate,
    saveSessionProgress: ctx.saveSessionProgress,
    setEvaluationError: ctx.setEvaluationError,
  });
}

export default function useFinalEvaluation({
  testId,
  session,
  allParts,
  allPartsConversation,
  currentPartNumber,
  conversation,
  acousticMetricsRef,
  saveSessionProgress,
  awardXP,
  setIsTestComplete,
  setShowUpgradeDialog,
  setProcessingStatus,
}) {
  const [loadingMessage, setLoadingMessage] = useState('Analyzing Performance...');
  const [finalEvaluation, setFinalEvaluation] = useState(null);
  const [freshReport, setFreshReport] = useState(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationError, setEvaluationError] = useState(null);

  useEffect(() => {
    const saved = session?.content_data?.finalEvaluation;
    const averaged = session?.content_data?.allEvaluations
      ? buildAverageSpeakingEvaluation(session.content_data.allEvaluations)
      : null;
    const legacy =
      !saved && !averaged && session?.score != null
        ? buildLegacySpeakingEvaluation(session.score)
        : null;
    setFinalEvaluation(saved || averaged || legacy || null);
    setEvaluationError(null);
    setIsEvaluating(false);
  }, [session?.id]);

  const requestFinalEvaluation = useCallback(
    async (allConversationsData) => {
      setIsEvaluating(true);
      setIsTestComplete(true);
      setEvaluationError(null);
      setLoadingMessage('AI is analyzing your response...');
      setProcessingStatus('AI is analyzing your response...');

      const conversationsToEvaluate = getConversationsToEvaluate({
        allConversationsData,
        allPartsConversation,
        currentPartNumber,
        conversation,
      });

      try {
        const claimed = await claimSpeakingEvaluation(session);
        if (!claimed) {
          const saved = await getSavedSpeakingEvaluation(session);
          if (saved) {
            setFinalEvaluation(saved);
            return;
          }
          setEvaluationError('This response is already being analyzed or has feedback.');
          return;
        }
        const response = await fetchEvaluation({
          testId,
          session,
          conversationsToEvaluate,
          acousticMetricsRef,
          allParts,
        });

        if (response.success && response.evaluation) {
          setFreshReport({
            sessionId: session?.id,
            allPartsConversation: response.allPartsConversation,
          });
          await handleEvaluationSuccess({
            response,
            session,
            conversationsToEvaluate,
            saveSessionProgress,
            setFinalEvaluation,
            setEvaluationError,
            awardXP,
          });
          return;
        }

        await handleFailedResponse({
          response,
          session,
          conversationsToEvaluate,
          saveSessionProgress,
          setEvaluationError,
        });
      } catch (evalError) {
        // The response may be lost after the server committed the report.
        // Recover it before treating the request as a failed evaluation.
        try {
          const saved = await getSavedSpeakingEvaluation(session);
          if (saved) {
            setFinalEvaluation(saved);
            setEvaluationError(null);
            return;
          }
        } catch (recoveryError) {
          console.warn('Could not check persisted speaking evaluation:', recoveryError);
        }
        await handleEvaluationCatchError({
          evalError,
          ctx: {
            session,
            conversationsToEvaluate,
            saveSessionProgress,
            setEvaluationError,
            setShowUpgradeDialog,
            setIsTestComplete,
          },
        });
      } finally {
        setIsEvaluating(false);
      }
    },
    [
      testId,
      allPartsConversation,
      currentPartNumber,
      conversation,
      session,
      allParts,
      awardXP,
      saveSessionProgress,
      acousticMetricsRef,
      setIsTestComplete,
      setShowUpgradeDialog,
      setProcessingStatus,
    ]
  );

  const languageGate = useSpeakingEvaluationLanguage(session?.id, requestFinalEvaluation);
  const fresh = Boolean(freshReport && freshReport.sessionId === session?.id);
  return {
    loadingMessage,
    finalEvaluation,
    setFinalEvaluation,
    isEvaluating,
    evaluationError,
    setEvaluationError,
    requestFinalEvaluation: languageGate.request,
    languageGate,
    freshReport: fresh,
    savedConversation: fresh ? freshReport.allPartsConversation : null,
  };
}
