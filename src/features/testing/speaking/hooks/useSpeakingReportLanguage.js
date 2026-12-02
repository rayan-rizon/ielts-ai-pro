import { useEffect, useMemo, useState } from 'react';
import { callEdgeFunction } from '@/utils/api';
import { useReportLanguage } from '@/features/testing/writing/report/useReportLanguage';
import { keepSafeTranslations } from '../../../../../supabase/functions/_shared/writingReportText';
import {
  applySpeakingReportText,
  collectSpeakingReportText,
} from '../../../../../supabase/functions/_shared/speakingReportText';

export const SPEAKING_TRANSLATION_ENABLED =
  import.meta.env.VITE_SPEAKING_REPORT_TRANSLATION === 'on';
const ENDPOINT = 'speaking-report-assist';

function useRecordEnglishChoice(sessionId, version, assign) {
  useEffect(() => {
    if (!assign) return;
    void callEdgeFunction(ENDPOINT, { sessionId, operation: 'language' }).catch(() => {});
  }, [sessionId, version, assign]);
}

function acceptsQuote(quote, maySpend) {
  return [quote?.code === 'credit_required', quote?.creditCost === 0.15, maySpend()].every(Boolean);
}

async function requestTranslation(request, maySpend) {
  try {
    return await callEdgeFunction(ENDPOINT, request);
  } catch (error) {
    if (!acceptsQuote(error?.details, maySpend)) throw error;
    return callEdgeFunction(ENDPOINT, { ...request, useCredit: true });
  }
}

function checkedTranslation(source, reply, language) {
  const safe = keepSafeTranslations(source, reply.data?.translations, language);
  if (Object.keys(safe).length !== Object.keys(source).length)
    throw new Error('Incomplete translation');
  return safe;
}

function loadTranslation(request, mode, isCurrent) {
  if (mode === 'cached') return callEdgeFunction(ENDPOINT, { ...request, cachedOnly: true });
  return requestTranslation(request, () => isCurrent() && mode === 'explicit');
}

function resultFor(reply, { key, identity, source, language }) {
  if (reply.data?.translations === null) return { key, missing: true };
  const items = JSON.parse(source);
  return { key, identity, source: items, translations: checkedTranslation(items, reply, language) };
}

function useSpeakingTranslation({ key, identity, sessionId, language, source, mode }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!key) return undefined;
    let current = true;
    const request = { sessionId, language, operation: 'translate' };
    loadTranslation(request, mode, () => current)
      .then((reply) => {
        if (current) setResult(resultFor(reply, { key, identity, source, language }));
      })
      .catch((error) => {
        if (!current) return;
        setResult((previous) => ({ ...previous, key, error: error?.details?.code || 'failed' }));
      });
    return () => {
      current = false;
    };
  }, [key, identity, sessionId, language, source, mode]);
  return result;
}

/** Keep already translated passages visible while answer feedback adds new text. */
function currentTranslations(result, identity, items) {
  if (result?.identity !== identity) return null;
  return Object.fromEntries(
    Object.entries(result.translations).filter(([path]) => result.source[path] === items[path])
  );
}

function shownStatus(result, key) {
  if (!key) return 'none';
  if (result?.key !== key) return 'loading';
  return result.error || (result.missing ? 'none' : 'ready');
}

function languageSelection(override, scope, fresh, preference) {
  if (override?.scope === scope) return { language: override.language, mode: 'explicit' };
  return {
    language: preference.preparing ? 'en' : preference.language,
    mode: fresh ? 'default' : 'cached',
  };
}

export function useSpeakingReportLanguage({ sessionId, report, fresh, enabled }) {
  const preference = useReportLanguage();
  const version = report.finalEvaluation?.generatedAt;
  const scope = JSON.stringify([sessionId, version]);
  const [override, setOverride] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const { language, mode } = languageSelection(override, scope, fresh, preference);

  const items = useMemo(() => collectSpeakingReportText(report), [report]);
  const source = JSON.stringify(items);
  const identity = JSON.stringify([scope, language]);
  const canTranslate = [enabled, sessionId, language !== 'en', source !== '{}'].every(Boolean);
  const key = canTranslate ? JSON.stringify([identity, source, attempt]) : null;
  const assign = [enabled, fresh, sessionId, language === 'en', !preference.preparing].every(
    Boolean
  );
  useRecordEnglishChoice(sessionId, version, assign);
  const result = useSpeakingTranslation({ key, identity, sessionId, language, source, mode });
  const translations = useMemo(
    () => currentTranslations(result, identity, items),
    [result, identity, items]
  );
  const shown = useMemo(
    () => (translations ? applySpeakingReportText(report, translations) : report),
    [report, translations]
  );

  const shownLanguage = Object.keys(translations ?? {}).length ? language : 'en';
  const status = shownStatus(result, key);
  const checkingPreference = preference.preparing || status === 'loading';
  return {
    language,
    pickerLanguage: mode === 'cached' ? shownLanguage : language,
    status,
    restoring: [enabled, mode === 'cached', checkingPreference, shownLanguage === 'en'].every(
      Boolean
    ),
    shown,
    shownLanguage,
    onChange: (value) => setOverride({ scope, language: value }),
    onRetry: () => setAttempt((value) => value + 1),
  };
}
