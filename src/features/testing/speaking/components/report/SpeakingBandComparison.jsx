import React, { useEffect, useRef, useState } from 'react';
import { callEdgeFunction } from '@/utils/api';
import { MUTED } from '@/features/dashboard/components/primitives';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { cn } from '@/lib/cn';
import { Segmented } from '@/features/testing/writing/report/components/reportUi';
import { GOAL_BOX, GOAL_TITLE, QUIET_BUTTON } from './reportStyles';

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
  const own = band === feedback.sampleBand ? feedback.suggestedAnswer : '';
  const sample = active?.data?.sample || own;
  // Keep the last sample on screen while the next band loads, so the card never collapses
  // and the page below does not jump.
  const lastShown = useRef({ sample: '', notes: [] });
  if (sample) lastShown.current = { sample, notes: active?.data?.notes || [] };
  const shown = sample ? { sample, notes: active?.data?.notes || [] } : lastShown.current;
  const loading = !active && !own;
  return (
    <figure className={cn('min-w-0 rounded-lg p-3', GOAL_BOX)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label={t('bandLabel')}
          value={band}
          onChange={setSelected}
          options={bands.map((value) => ({ value, label: `${t('bandLabel')} ${value}` }))}
        />
        {loading && (
          <span role="status" className={cn('text-[11.5px] font-semibold', GOAL_TITLE)}>
            {t('writingBand', { band })}
          </span>
        )}
      </div>
      <div
        className={cn(
          'min-h-[11rem] transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
          loading && shown.sample && 'opacity-50'
        )}
        aria-busy={loading}
      >
        {loading && !shown.sample && !active?.failed ? (
          <div className="mt-3 space-y-2.5" aria-hidden="true">
            <div className="h-3.5 w-full animate-pulse rounded bg-[#16966c]/15 dark:bg-[#7fe0bb]/15" />
            <div className="h-3.5 w-11/12 animate-pulse rounded bg-[#16966c]/15 dark:bg-[#7fe0bb]/15" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-[#16966c]/15 dark:bg-[#7fe0bb]/15" />
            <div className="mt-4 space-y-2 border-t border-[#e4e2f0] pt-2.5 dark:border-white/[0.07]">
              <div className="h-3 w-32 animate-pulse rounded bg-[#e4e2f0] dark:bg-white/10" />
              <div className="h-3 w-full animate-pulse rounded bg-[#e4e2f0]/80 dark:bg-white/[0.07]" />
              <div className="h-3 w-10/12 animate-pulse rounded bg-[#e4e2f0]/80 dark:bg-white/[0.07]" />
            </div>
          </div>
        ) : (
          <>
            {shown.sample && (
              <blockquote
                dir="ltr"
                lang="en"
                className="mt-2.5 break-words text-[13.5px] leading-[1.7] text-slate-800 dark:text-slate-100"
              >
                {shown.sample}
              </blockquote>
            )}
            <BandNotes notes={shown.notes} band={band} t={t} />
          </>
        )}
      </div>
      {active?.failed && (
        <button className={cn(QUIET_BUTTON, 'mt-2')} type="button" onClick={retry}>
          {t('tryAgain')}
        </button>
      )}
    </figure>
  );
}
