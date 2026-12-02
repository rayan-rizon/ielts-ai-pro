import { useCallback, useEffect, useMemo, useState } from 'react';
import { taskTypeOf } from '../utils/writingReportModel';
import { requestReportAssist } from './reportAssistClient';
import {
  hasReportText,
  reportVersion,
  translateReport,
  translationRequest,
  translationStatus,
} from './reportTranslation';

export { hasReportText, translateReport } from './reportTranslation';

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

/** Runs one translation per key; a late reply for an old key is ignored. */
function useKeyedResult(key, mode, load) {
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
  }, [key, mode, attempt]);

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
    return translateReport(feedback, sessionId, language, 'paid');
  }
}

export function useTranslatedReport({
  feedback,
  sessionId,
  language,
  allowCredit = false,
  cachedOnly = false,
}) {
  const key = translationKey(translationRequest(feedback, sessionId, language), feedback);
  const [mine, retry] = useKeyedResult(key, cachedOnly ? 'cached' : allowCredit, (isCurrent) =>
    cachedOnly
      ? translateReport(feedback, sessionId, language, 'cached')
      : loadTranslation(feedback, sessionId, language, () => allowCredit && isCurrent())
  );
  const shown = mine?.feedback || feedback;
  const status = translationStatus(key, mine, hasReportText(feedback, language));
  return useMemo(() => ({ shown, status, retry }), [shown, status, retry]);
}
