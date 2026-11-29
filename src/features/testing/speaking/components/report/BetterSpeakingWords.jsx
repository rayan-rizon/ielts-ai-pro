import { speakingReportT } from '../../utils/speakingReportStrings';
import React from 'react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { Panel, MUTED, TITLE, WELL } from '@/features/dashboard/components/primitives.jsx';
import {
  useWritingVocabularySave,
  normalizeVocabularyTerm,
} from '@/features/testing/writing/hooks/useWritingVocabularySave';
import { cn } from '@/lib/cn';
import { QUIET_BUTTON } from './reportStyles';

export function betterSpeakingWords(answers) {
  const distinct = new Map();
  for (const { text, feedback } of answers) {
    for (const entry of feedback?.betterWords ?? []) {
      const { original, better, reason } = entry ?? {};
      const key = normalizeVocabularyTerm(original);
      if (!key || !better || !reason || !text.includes(original) || distinct.has(key)) continue;
      distinct.set(key, { original, better, reason });
      if (distinct.size === 5) return [...distinct.values()];
    }
  }
  return [...distinct.values()];
}

export default function BetterSpeakingWords({ words, language }) {
  const { userProfile } = useAuth();
  const t = speakingReportT(language);
  const saver = useWritingVocabularySave(userProfile, 'Speaking');
  if (!words.length) return null;
  return (
    <Panel className="col-span-12 min-w-0 overflow-hidden p-4">
      <h2 className={TITLE}>{t('betterWords')}</h2>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {words.map(({ original, better, reason }) => {
          const key = normalizeVocabularyTerm(better);
          const saved = saver.savedVocabularyTerms.has(key);
          const saving = saver.savingVocabularyTerms.has(key);
          return (
            <li className={cn(WELL, 'min-w-0 rounded-lg p-3')} key={original}>
              <p className="break-words text-sm font-semibold" lang="en" dir="ltr">
                {original} → {better}
              </p>
              <p className={cn(MUTED, 'mb-2 text-xs')}>{reason}</p>
              <button
                type="button"
                className={QUIET_BUTTON}
                disabled={saved || saving}
                onClick={() =>
                  void saver.onSaveVocabularyWord({ word: better, original, context: reason })
                }
              >
                {saved ? 'Saved' : saving ? 'Saving…' : 'Save to my word list'}
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
