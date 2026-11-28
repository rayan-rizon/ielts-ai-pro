import { useCallback, useEffect, useState } from 'react';
import { useReportLanguage } from '../../../report/useReportLanguage';
import { useWritingFeedback } from './useWritingFeedback';

function useResumeEvaluation({ intent, scope, blocked, resume, setIntent }) {
  useEffect(() => {
    if (!intent) return;
    if (intent.scope !== scope) {
      setIntent(null);
    } else if (!blocked) {
      setIntent(null);
      void resume();
    }
  }, [intent, scope, blocked, resume, setIntent]);
}

function promptFor(intent, scope, preference, setIntent) {
  if (intent?.scope !== scope) return null;
  const showPrompt = [preference.needsChoice, preference.saveFailed, intent.ask].some(Boolean);
  if (!showPrompt) return null;
  return {
    saveFailed: preference.saveFailed,
    onChoose: async (language) => {
      setIntent({ scope, ask: true });
      if (await preference.choose(language)) {
        setIntent((current) => (current?.scope === scope ? { scope, ask: false } : current));
      }
    },
  };
}

export function useWritingEvaluationLanguage(awardXP, session, activeType) {
  const preference = useReportLanguage();
  const [intent, setIntent] = useState(null);
  const scope = session ? `${session.id}:${activeType}` : null;
  const languagePrompt = promptFor(intent, scope, preference, setIntent);
  const ask = preference.needsChoice || Boolean(languagePrompt);
  const blocked = ask || preference.preparing;

  const canStartEvaluation = useCallback(() => {
    if (!blocked) return true;
    setIntent({ scope, ask });
    return false;
  }, [scope, ask, blocked]);

  const { handleGetFeedback } = useWritingFeedback(awardXP, canStartEvaluation);
  useResumeEvaluation({ intent, scope, blocked, resume: handleGetFeedback, setIntent });

  return { handleGetFeedback, languagePrompt };
}
