import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  applyReportText,
  collectReportText,
  keepSafeTranslations,
} from '../../../../../supabase/functions/_shared/writingReportText';
import { taskTypeOf } from '../utils/writingReportModel';
import { forgetReportAssistAnswer, requestReportAssist } from './reportAssistClient';

/*
 * Translations the learner agreed to spend credits on. Shared, so the report
 * and the essay beside it both update after one tap.
 */
const agreed = new Set();
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const agree = (key) => {
  agreed.add(key);
  listeners.forEach((listener) => listener());
};
export const resetTranslationAgreementsForTests = () => agreed.clear();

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

function translationFailure({ code, creditCost }) {
  if (code === 'credit_required')
    return creditCost === TRANSLATION_CREDIT_COST ? 'offer' : 'price_unavailable';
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
    load()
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

/**
 * Tracks one language version, including its price if a new translation needs approval.
 */
export function useTranslatedReport({ feedback, sessionId, language }) {
  const key = translationKey(translationRequest(feedback, sessionId, language), feedback);
  const paying = useSyncExternalStore(subscribe, () => agreed.has(key));
  const [mine, retry] = useKeyedResult(key, paying, () =>
    translateReport(feedback, sessionId, language, paying)
  );
  const shown = mine?.feedback || feedback;
  const { creditCost, creditBalance } = mine?.error ?? {};
  const status = statusOf(key, mine, hasReportText(feedback, language));
  return useMemo(
    () => ({ shown, status, creditCost, creditBalance, retry, translate: () => agree(key) }),
    [shown, status, creditCost, creditBalance, key, retry]
  );
}
