import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  applyReportText,
  collectReportText,
  keepSafeTranslations,
} from '../../../../../supabase/functions/_shared/writingReportText';
import { taskTypeOf } from '../utils/writingReportModel';
import { forgetReportAssistAnswer, requestReportAssist } from './reportAssistClient';

export const hasReportText = (feedback, language) =>
  language !== 'en' && Object.keys(collectReportText(feedback)).length > 0;

/** The request for a report's translation, or null when none is needed. */
function translationRequest(feedback, sessionId, language) {
  if (!sessionId || !hasReportText(feedback, language)) return null;
  return { sessionId, taskType: taskTypeOf(feedback), operation: 'translate', language };
}

/** Translated copy of the report. */
export async function translateReport(feedback, sessionId, language, paying = false) {
  const request = translationRequest(feedback, sessionId, language);
  if (!request) return feedback;
  const payload = paying ? { ...request, useCredit: true } : request;
  const version = reportVersion(feedback);
  const data = await requestReportAssist(payload, version);
  const source = collectReportText(feedback);
  const safe = keepSafeTranslations(source, data.translations, language);
  if (Object.keys(safe).length !== Object.keys(source).length) {
    forgetReportAssistAnswer(payload, version);
    throw new Error('The translation was incomplete');
  }
  return applyReportText(feedback, safe);
}

const reportVersion = (feedback) =>
  [feedback.generatedAt, feedback.sourceFingerprint].filter(Boolean).join('|');

/** Identifies one translation: the report version, attempt and language. */
function translationKey(request, feedback) {
  if (!request) return null;
  return `${request.sessionId}|${request.taskType}|${request.language}|${reportVersion(feedback)}`;
}

export function useAssignEnglishReport(feedback, sessionId, language) {
  const task = taskTypeOf(feedback);
  const version = reportVersion(feedback);
  useEffect(() => {
    if (language !== 'en' || !sessionId) return;
    requestReportAssist({ sessionId, taskType: task, operation: 'language' }, version).catch(
      () => {}
    );
  }, [sessionId, task, version, language]);
}

export const TRANSLATION_CREDIT_COST = 0.15;

function translationFailure({ code }) {
  if (code === 'credit_required') return 'price_unavailable';
  return code === 'no_credit' ? 'no_credit' : 'failed';
}

function statusOf(key, result, needsTranslation) {
  if (!key) return needsTranslation ? 'unavailable' : 'none';
  if (result?.error) return translationFailure(result.error);
  return result?.feedback ? 'ready' : 'loading';
}

/** Runs one translation per key; a late reply for an old key is ignored. */
function useKeyedResult(key, paying, load) {
  const [result, setResult] = useState({ key: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) return undefined;
    let current = true;
    setResult({ key });
    load(() => current)
      .then((feedback) => current && setResult({ key, feedback }))
      .catch((error) => current && setResult({ key, error }));
    return () => {
      current = false;
    };
    // `key` stands for everything `load` reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, paying, attempt]);

  const mine = key && result.key === key ? result : null;
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return [mine, retry];
}

async function loadTranslation(feedback, sessionId, language, maySpendCredit) {
  try {
    return await translateReport(feedback, sessionId, language);
  } catch (error) {
    const matchesPrice =
      error.code === 'credit_required' && error.creditCost === TRANSLATION_CREDIT_COST;
    if (!matchesPrice || !maySpendCredit()) throw error;
    return translateReport(feedback, sessionId, language, true);
  }
}

export function useTranslatedReport({ feedback, sessionId, language, allowCredit = false }) {
  const key = translationKey(translationRequest(feedback, sessionId, language), feedback);
  const [mine, retry] = useKeyedResult(key, allowCredit, (isCurrent) =>
    loadTranslation(feedback, sessionId, language, () => allowCredit && isCurrent())
  );
  const shown = mine?.feedback || feedback;
  const status = statusOf(key, mine, hasReportText(feedback, language));
  return useMemo(() => ({ shown, status, retry }), [shown, status, retry]);
}
