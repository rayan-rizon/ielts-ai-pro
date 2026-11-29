import React from 'react';
import { cn } from '@/lib/cn';
import { MUTED, NUM, Panel, PanelTitle } from '@/features/dashboard/components/primitives';
import { formatBandScore } from '../../utils/speakingReportSummary';
import { describeSound } from '../../utils/speakingDrillLibrary';

const SEVERITY_TONE = {
  major: 'bg-[rgb(var(--signal-fault))]',
  moderate: 'bg-[rgb(var(--signal-warn))]',
};

/**
 * Pronunciation, in the open. The band and clarity always show; sounds and words appear when the
 * checked audio sample found any, and an honest note covers the case where no sample was checked.
 */
export default function PronunciationCard({ band, clarity, prosody, breakdown }) {
  if (!Number.isFinite(Number(band)) && clarity == null && prosody == null) return null;
  const sounds = breakdown?.problematicSounds || [];
  const words = breakdown?.wordIssues || [];
  const checked = clarity != null || prosody != null || sounds.length > 0 || words.length > 0;
  return (
    <Panel className="overflow-hidden p-4" aria-labelledby="speaking-pronunciation-title">
      <PanelTitle
        label={<span id="speaking-pronunciation-title">Pronunciation</span>}
        accent
        tip="Checked on a short part of your recording in each part, so use it as a guide. Regional accents do not lower your score when speech is clear."
      />
      <div className="flex flex-wrap items-end gap-5">
        {Number.isFinite(Number(band)) && (
          <div>
            <p
              className={cn(
                NUM,
                'text-3xl font-extrabold leading-none text-slate-900 dark:text-white'
              )}
            >
              {formatBandScore(band)}
            </p>
            <p className={cn('mt-1 text-[11.5px]', MUTED)}>band</p>
          </div>
        )}
        {clarity != null && (
          <div>
            <p
              className={cn(
                NUM,
                'text-3xl font-extrabold leading-none text-slate-900 dark:text-white'
              )}
            >
              {clarity}
              <span className={cn('ml-0.5 text-sm font-semibold', MUTED)}>/100</span>
            </p>
            <p className={cn('mt-1 text-[11.5px]', MUTED)}>clarity</p>
          </div>
        )}
        {prosody != null && (
          <div>
            <p
              className={cn(
                NUM,
                'text-3xl font-extrabold leading-none text-slate-900 dark:text-white'
              )}
            >
              {prosody}
              <span className={cn('ml-0.5 text-sm font-semibold', MUTED)}>/100</span>
            </p>
            <p className={cn('mt-1 text-[11.5px]', MUTED)}>intonation &amp; rhythm</p>
          </div>
        )}
      </div>

      {sounds.length > 0 && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-slate-700 dark:text-slate-200">
          Sounds to work on:{' '}
          <span className="font-bold">{sounds.slice(0, 4).map(describeSound).join(', ')}</span>
        </p>
      )}
      {words.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {words.slice(0, 6).map((item) => (
            <li key={item.word} className="flex items-baseline gap-2 text-[12.5px]">
              <span
                className={cn(
                  'h-1.5 w-1.5 shrink-0 -translate-y-px rounded-full',
                  SEVERITY_TONE[item.severity] || 'bg-slate-300 dark:bg-white/30'
                )}
                aria-hidden="true"
              />
              <span className="font-semibold text-slate-800 dark:text-slate-100">{item.word}</span>
              <span className={MUTED}>{item.issue}</span>
            </li>
          ))}
        </ul>
      )}
      {checked && sounds.length === 0 && words.length === 0 && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          No sounds or words stood out in the part we checked.
        </p>
      )}
      {!checked && (
        <p className={cn('mt-3 text-[12.5px] leading-relaxed', MUTED)}>
          No audio sample was checked for this test, so the band comes from the transcript.
        </p>
      )}
    </Panel>
  );
}
