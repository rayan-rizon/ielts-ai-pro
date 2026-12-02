import {
  applyReportText,
  collectReportText,
  keepSafeTranslations,
} from '../../../../../supabase/functions/_shared/writingReportText';
import { taskTypeOf } from '../utils/writingReportModel';
import { forgetReportAssistAnswer, requestReportAssist } from './reportAssistClient';

const translationFlags = {
  default: {},
  paid: { useCredit: true },
  cached: { cachedOnly: true },
};

export const hasReportText = (feedback, language) =>
  language !== 'en' && Object.keys(collectReportText(feedback)).length > 0;

/** The request for a report's translation, or null when none is needed. */
export function translationRequest(feedback, sessionId, language) {
  if (!sessionId || !hasReportText(feedback, language)) return null;
  return { sessionId, taskType: taskTypeOf(feedback), operation: 'translate', language };
}

/** Translated copy of the report. */
export async function translateReport(feedback, sessionId, language, mode = 'default') {
  const request = translationRequest(feedback, sessionId, language);
  if (!request) return feedback;
  const payload = { ...request, ...translationFlags[mode] };
  const version = reportVersion(feedback);
  const data = await requestReportAssist(payload, version);
  if (data.translations === null && mode === 'cached') return null;
  const source = collectReportText(feedback);
  const safe = keepSafeTranslations(source, data.translations, language);
  if (Object.keys(safe).length !== Object.keys(source).length) {
    forgetReportAssistAnswer(payload, version);
    throw new Error('The translation was incomplete');
  }
  return applyReportText(feedback, safe);
}

export const reportVersion = (feedback) =>
  [feedback.generatedAt, feedback.sourceFingerprint].filter(Boolean).join('|');

const failureStatus = {
  credit_required: 'price_unavailable',
  no_credit: 'no_credit',
};

const pendingStatus = new Map([
  [null, 'original'],
  [undefined, 'loading'],
]);

export function translationStatus(key, result, needsTranslation) {
  if (!key) return needsTranslation ? 'unavailable' : 'none';
  if (result?.error) return failureStatus[result.error.code] ?? 'failed';
  return pendingStatus.get(result?.feedback) ?? 'ready';
}
