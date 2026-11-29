import { useCallback, useEffect, useState } from 'react';
import { useReportLanguage } from '@/features/testing/writing/report/useReportLanguage';
import { SPEAKING_TRANSLATION_ENABLED } from './useSpeakingReportLanguage';

export function useSpeakingEvaluationLanguage(sessionId, evaluate) {
  const preference = useReportLanguage();
  const [intent, setIntent] = useState(null);
  const waiting = Boolean(intent && intent.sessionId === sessionId);
  const needsChoice = preference.needsChoice || (waiting && intent.ask);
  const blocked = needsChoice || preference.preparing || preference.saveFailed;

  const request = useCallback(
    (...args) => {
      if (!SPEAKING_TRANSLATION_ENABLED || !blocked) return evaluate(...args);
      setIntent({ sessionId, args, ask: needsChoice || preference.saveFailed });
    },
    [blocked, evaluate, sessionId, needsChoice, preference.saveFailed]
  );

  useEffect(() => {
    if (!intent) return;
    if (!waiting || !blocked) {
      setIntent(null);
      if (waiting) void evaluate(...intent.args);
    }
  }, [intent, waiting, blocked, evaluate]);

  const choose = async (language) => {
    setIntent((current) => current && { ...current, ask: true });
    if (await preference.choose(language)) {
      setIntent((current) =>
        current?.sessionId === sessionId ? { ...current, ask: false } : current
      );
    }
  };
  return { request, prompt: waiting && needsChoice, choose, saveFailed: preference.saveFailed };
}
