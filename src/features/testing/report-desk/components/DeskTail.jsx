import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import WavingCoachArtwork from '@/features/ai-coach/components/WavingCoachArtwork';
import { AI_COACH_ENABLED, saveCoachDraft } from '@/features/ai-coach/config';
import { useAuth } from '@/features/auth/context/AuthContext';
import {
  normalizeVocabularyTerm,
  useWritingVocabularySave,
} from '@/features/testing/writing/hooks/useWritingVocabularySave';
import { localDayKey } from '@/features/testing/speaking/utils/speakingReportPractice';
import { dayNames } from '../deskStrings';
import { ENGLISH } from './deskUi';

const saveLabel = (saved, saving) => (saved ? 'savedWord' : saving ? 'wlSaving' : 'saveWord');

/** Words to use instead, each with a button that saves it to Vocabulary. */
export function WordSwaps({ t, words, source, headingId, lead }) {
  const { userProfile } = useAuth();
  const saver = useWritingVocabularySave(userProfile, source);
  if (!words.length) return null;
  return (
    <section className="rd-card" aria-labelledby={headingId}>
      <h2 className="rd-h2" id={headingId}>
        {t('insteadTitle')}
      </h2>
      {lead && <p className="rd-lead">{lead}</p>}
      <ul style={{ marginTop: 6 }}>
        {words.map(({ original, better, reason, also = [], context, keep }) => {
          const key = normalizeVocabularyTerm(better);
          const saved = saver.savedVocabularyTerms.has(key);
          const saving = saver.savingVocabularyTerms.has(key);
          const save = () => void saver.onSaveVocabularyWord({ word: better, original, context });
          return (
            <li key={original} className="rd-sw">
              <div>
                <span {...ENGLISH}>
                  {keep ? <span className="rd-was">{original}</span> : <s>{original}</s>}{' '}
                  <b>{better}</b>
                </span>
                {reason && <p dir="auto">{reason}</p>}
                {also.length > 0 && (
                  <p>
                    {t('wlAlsoSay')} <bdi {...ENGLISH}>{also.join(', ')}</bdi>
                  </p>
                )}
              </div>
              <button
                type="button"
                className="rd-b"
                disabled={saved || saving}
                onClick={save}
                aria-label={`${t(saveLabel(saved, saving))}: ${better}`}
              >
                {t(saveLabel(saved, saving))}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Seven days to tick for one drill. A day that has not come yet cannot be ticked. */
export function DayTicks({ t, title, week, done, onToggle }) {
  const today = localDayKey();
  return (
    <div className="rd-days" role="group" aria-label={t('daysFor', { title })}>
      {week.map(({ key }) => {
        const names = dayNames(key);
        const checked = done.includes(key);
        return (
          <button
            key={key}
            type="button"
            {...ENGLISH}
            className={cn(key === today && 'rd-today')}
            aria-pressed={checked}
            aria-label={names.full}
            disabled={key > today}
            onClick={() => onToggle(key)}
          >
            {checked ? <Check size={17} strokeWidth={3} aria-hidden="true" /> : names.short}
          </button>
        );
      })}
    </div>
  );
}

const QUESTIONS = ['avaQFirst', 'avaQWhy', 'avaQPlan'];

/** Opens Ava with this test attached; a question is typed in, ready to send. */
export function AvaCard({ t, draft, sessionId, skill }) {
  if (!AI_COACH_ENABLED) return null;
  const open = (message) =>
    saveCoachDraft({
      message,
      sourceReference: sessionId ? { type: 'test_session', id: sessionId } : null,
    });
  // Names the report: a bare "What should I work on first?" gets advice on every skill.
  const ask = (key) => `${t('avaAbout', { skill })} ${t(key)}`;
  return (
    <section className="rd-card rd-ava" aria-labelledby="desk-ava">
      <span className="rd-avatar ask-ai-coach-avatar" aria-hidden="true">
        <WavingCoachArtwork className="h-full w-full overflow-visible" />
      </span>
      <div>
        <h2 className="rd-h3" id="desk-ava">
          {t('avaAsk')}
        </h2>
        <div className="rd-act rd-asks">
          {QUESTIONS.map((key) => (
            <Link key={key} to="/ai-coach" className="rd-b" onClick={() => open(ask(key))}>
              {t(key)}
            </Link>
          ))}
        </div>
      </div>
      <Link to="/ai-coach" className="rd-b rd-p" onClick={() => open(draft)}>
        {t('avaOpen')}
      </Link>
    </section>
  );
}
