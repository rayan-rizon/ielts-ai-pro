import React, { useEffect, useState } from 'react';
import { callEdgeFunction } from '@/utils/api';
import { MUTED, TILE } from '@/features/dashboard/components/primitives';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { cn } from '@/lib/cn';
import { Segmented } from '@/features/testing/writing/report/components/reportUi';
import { QUIET_BUTTON } from './reportStyles';

function BandNotes({ notes, band, t }) {
  if (!notes?.length) return null;
  return (
    <div className="mt-3 border-t border-[#e4e2f0] pt-2 dark:border-white/[0.07]">
      <p className="text-xs font-bold">{t('whatMakes', { band })}</p>
      <ol className={cn('mt-1 list-decimal space-y-1 ps-4 text-xs', MUTED)}>
        {notes.map(({ phrase, why }) => (
          <li key={phrase}>
            <strong dir="ltr" lang="en">
              {phrase}
            </strong>{' '}
            · {why}
          </li>
        ))}
      </ol>
    </div>
  );
}

function useComparison({ sessionId, band, index, language }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const key = JSON.stringify([sessionId, band, index, language, attempt]);
  useEffect(() => {
    let current = true;
    callEdgeFunction('speaking-report-assist', {
      sessionId,
      band,
      index,
      language,
      operation: 'model',
    })
      .then((reply) => {
        if (current) setResult({ key, data: reply.data });
      })
      .catch(() => {
        if (current) setResult({ key, failed: true });
      });
    return () => {
      current = false;
    };
  }, [key, sessionId, band, index, language]);
  return {
    active: result?.key === key ? result : null,
    retry: () => setAttempt((count) => count + 1),
  };
}

export function SpeakingBandComparison({ sessionId, feedback, language, score }) {
  const [selected, setSelected] = useState(null);
  const preferred = feedback.sampleBand || (score >= 7 ? 8 : 7);
  const band = selected ?? preferred;
  const t = reportT(language);
  const bands = [7, 8].filter((value) => value > score);
  const { active, retry } = useComparison({ sessionId, band, index: feedback.index, language });
  const sample =
    active?.data?.sample || (band === feedback.sampleBand ? feedback.suggestedAnswer : '');
  return (
    <figure className={cn(TILE, 'p-3')}>
      <Segmented
        label={t('bandLabel')}
        value={band}
        onChange={setSelected}
        options={bands.map((value) => ({ value, label: `${t('bandLabel')} ${value}` }))}
      />
      {sample && (
        <blockquote
          dir="ltr"
          lang="en"
          className="mt-2 text-[13px] leading-relaxed text-slate-800 dark:text-slate-100"
        >
          {sample}
        </blockquote>
      )}
      {!active && (
        <p role="status" className={cn('mt-2 text-xs', MUTED)}>
          {t('writingBand', { band })}
        </p>
      )}
      {active?.failed && (
        <button className={cn(QUIET_BUTTON, 'mt-2')} type="button" onClick={retry}>
          {t('tryAgain')}
        </button>
      )}
      <BandNotes notes={active?.data?.notes} band={band} t={t} />
    </figure>
  );
}
