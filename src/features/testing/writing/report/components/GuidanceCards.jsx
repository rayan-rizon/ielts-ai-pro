import React from 'react';
import { AlertTriangle, ArrowUpRight, Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM, Pill, WELL } from '@/features/dashboard/components/primitives.jsx';
import { BODY, CARD, ENGLISH, HAIRLINE, HEADING, TEXT_BUTTON } from './reportStyles';
import { CheckMark } from './reportUi';

const showPassage = (onShowInEssay, text) =>
  onShowInEssay && text ? () => onShowInEssay({ originalText: text }) : null;

export function ChartCheckCard({ t, check }) {
  if (!check) return null;
  const covered = check.features.filter((feature) => feature.covered).length;
  const matched = check.status === 'ok';
  const signal = matched ? 'ok' : check.status === 'fault' ? 'fault' : 'warn';
  const chip = {
    ok: 'bg-[rgb(var(--signal-ok)/0.12)] text-[rgb(var(--signal-ok))]',
    warn: 'bg-[rgb(var(--signal-warn)/0.12)] text-[rgb(var(--signal-warn))]',
    fault: 'bg-[rgb(var(--signal-fault)/0.12)] text-[rgb(var(--signal-fault))]',
  }[signal];
  const Icon = matched ? Check : AlertTriangle;
  const allCovered = covered === check.features.length;

  return (
    <section
      className={cn(CARD, 'flex h-full flex-col p-4 @2xl:px-6 @2xl:py-[22px]')}
      aria-labelledby="writing-chart-title"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', chip)}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="writing-chart-title" className={HEADING}>
            {t(matched ? 'chartRight' : 'chartCheck')}
          </h2>
          <p className={cn('mt-0.5', BODY)}>{check.message}</p>
        </div>
      </div>

      {check.features.length > 0 && (
        <div className={cn('mt-3.5 flex-1 border-t pt-3.5', HAIRLINE)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
              {t('mainFeatures')}
            </h3>
            <Pill tone={allCovered ? 'ok' : 'warn'} className={NUM}>
              {t('featuresMentioned', { covered, total: check.features.length })}
            </Pill>
          </div>
          <ul className="mt-2.5 space-y-2">
            {check.features.map((feature, index) => (
              <li key={`${index}-${feature.text}`} className="flex items-start gap-2.5">
                <CheckMark done={feature.covered} />
                <span className={cn('min-w-0 leading-snug', BODY)}>
                  {feature.text}
                  {!feature.covered && (
                    <span className="mt-0.5 block text-[12px] font-semibold text-[rgb(var(--signal-warn))]">
                      {t('featureMissing')}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function AlsoWorkOn({ t, priorities, onShowInEssay }) {
  if (priorities.length === 0) return null;
  return (
    <section
      className={cn(CARD, 'flex h-full flex-col p-4 @2xl:px-6 @2xl:py-[22px]')}
      aria-labelledby="writing-also-title"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="writing-also-title" className={HEADING}>
          {t('alsoWorkOn')}
        </h2>
        <Pill tone="neutral" className={NUM}>
          {priorities.length}
        </Pill>
      </div>
      <ol className="mt-2.5 divide-y divide-[#eeedf6] dark:divide-white/[0.07]">
        {priorities.map((priority, index) => {
          const onShow = showPassage(onShowInEssay, priority.evidenceText);
          return (
            <li
              key={`${index}-${priority.issue}`}
              className="flex gap-3 py-3 first:border-t first:border-[#eeedf6] dark:first:border-white/[0.07] last:pb-0"
            >
              <span
                className={cn(
                  WELL,
                  NUM,
                  'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md text-[11.5px] font-bold text-slate-700 dark:text-slate-200'
                )}
                aria-hidden="true"
              >
                {index + 2}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold leading-snug text-slate-900 dark:text-white">
                  {priority.issue || priority.action}
                </p>
                {priority.issue && priority.action && (
                  <p className={cn('mt-1 leading-snug', BODY)}>{priority.action}</p>
                )}
                {(priority.criterion || onShow) && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {priority.criterion && (
                      <Pill tone="neutral">
                        <bdi {...ENGLISH}>{priority.criterion}</bdi>
                      </Pill>
                    )}
                    {onShow && (
                      <button
                        type="button"
                        className={cn(
                          TEXT_BUTTON,
                          'min-h-7 gap-0.5 text-[12px] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]'
                        )}
                        onClick={onShow}
                      >
                        {t('showInEssay')}
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function StrengthsCard({ t, strengths }) {
  if (strengths.length === 0) return null;
  return (
    <section
      className={cn(CARD, 'flex h-full flex-col p-4 @2xl:px-6 @2xl:py-[22px]')}
      aria-labelledby="writing-strengths-title"
    >
      <h2 id="writing-strengths-title" className={HEADING}>
        {t('strengthsTitle')}
      </h2>
      <ul className="mt-3 divide-y divide-[#eeedf6] dark:divide-white/[0.07]">
        {strengths.map((strength, index) => (
          <li
            key={`${index}-${strength}`}
            className={cn('flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0', BODY)}
          >
            <span
              className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[rgb(var(--signal-ok)/0.14)] text-[rgb(var(--signal-ok))]"
              aria-hidden="true"
            >
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1">{strength}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
