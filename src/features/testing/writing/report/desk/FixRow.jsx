import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ENGLISH } from '@/features/testing/report-desk/components/deskUi';

export const fixKey = (fix) => `${fix.group}:${fix.original}`;

function Correction({ t, fix }) {
  if (!fix.replacement)
    return (
      <span className="rd-idea" {...ENGLISH}>
        {fix.original}
      </span>
    );
  return (
    <>
      <s {...ENGLISH}>{fix.original}</s>
      <span className="rd-arrow" role="img" aria-label={t('becomes')}>
        {t.rtl ? '←' : '→'}
      </span>
      <b {...ENGLISH}>{fix.replacement}</b>
    </>
  );
}

/** One correction, its reason, and a tick for "I fixed this in my draft". */
export function FixRow({ t, fix, done, onToggle, onUse }) {
  const label = t(done ? 'fixedAria' : 'markFixedAria', { original: fix.original });
  return (
    <li className={cn('rd-fixrow', done && 'rd-done')}>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={label}
        onClick={onToggle}
      >
        <span className={cn('rd-tick', done && 'rd-y')}>
          <Check size={14} strokeWidth={3.4} aria-hidden="true" />
        </span>
      </button>
      <div>
        <Correction t={t} fix={fix} />
        {fix.advice && (
          <p dir="auto">
            {t('whatToDo')}: {fix.advice}
          </p>
        )}
        {fix.explanation && <p dir="auto">{fix.explanation}</p>}
        {onUse && fix.replacement && !done && (
          <button type="button" className="rd-use" onClick={onUse}>
            {t('useInDraft')}
          </button>
        )}
      </div>
    </li>
  );
}
