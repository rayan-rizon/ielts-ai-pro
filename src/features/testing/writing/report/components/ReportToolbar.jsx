import React, { useId } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import {
  REPORT_LANGUAGES,
  reportLanguage,
} from '../../../../../../supabase/functions/_shared/reportLanguages';
import { TRANSLATION_CREDIT_COST } from '../useTranslatedReport';
import { QUIET_BUTTON, TEXT_BUTTON } from './reportStyles';

export function ReportLanguagePicker({ t, onLanguageChange, creditNote }) {
  const pickerId = useId();
  const labelId = `${pickerId}-label`;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <label
        id={labelId}
        htmlFor={pickerId}
        className="sr-only lg:not-sr-only text-[12.5px] font-medium text-slate-500 dark:text-slate-400"
      >
        {t('reportLanguage')}
      </label>
      <Select value={t.language} onValueChange={onLanguageChange} dir={t.rtl ? 'rtl' : 'ltr'}>
        <SelectTrigger
          id={pickerId}
          aria-labelledby={labelId}
          className={cn(
            'h-8 w-auto max-w-full sm:min-w-[7rem] gap-2 rounded-lg border border-[#e4e2f0] bg-white px-2.5 py-1 text-[12.5px] font-semibold text-slate-800 shadow-none transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#cfcce4] hover:bg-white focus:outline-none focus:ring-0 focus-visible:border-[#5a63df]/60 focus-visible:ring-1 focus-visible:ring-[#5a63df]/40 active:scale-[0.98] dark:border-white/[0.07] dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08]'
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          align="end"
          className="min-w-[12rem] rounded-xl border border-[#e4e2f0] bg-white p-1 shadow-[0_10px_28px_-8px_rgba(23,24,61,0.14)] dark:border-white/[0.1] dark:bg-[#141319] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.5)]"
        >
          <p className="max-w-60 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300">
            {creditNote}
          </p>
          {REPORT_LANGUAGES.map((language) => (
            <SelectItem
              key={language.code}
              value={language.code}
              lang={language.code}
              className="cursor-pointer rounded-lg py-1.5 ps-2.5 pe-8 text-[12.5px] font-medium text-slate-700 transition-colors duration-100 focus:bg-[#f2f1fb] focus:text-[#3e46b8] data-[state=checked]:font-semibold data-[state=checked]:text-[#5a63df] dark:text-slate-200 dark:focus:bg-white/[0.07] dark:focus:text-white dark:data-[state=checked]:text-[#afb5ff]"
            >
              {language.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ReportToolbar({
  t,
  onLanguageChange,
  onDownloadPdf,
  isDownloadingPdf,
  canDownload = true,
  children,
}) {
  return (
    <div
      lang={t.language}
      dir={t.rtl ? 'rtl' : 'ltr'}
      className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end"
    >
      <ReportLanguagePicker
        t={t}
        onLanguageChange={onLanguageChange}
        creditNote={t('pickerCreditNote', {
          cost: creditLabel(t.language, TRANSLATION_CREDIT_COST),
        })}
      />
      <button
        type="button"
        className={cn(
          QUIET_BUTTON,
          'min-h-0 h-8 rounded-lg border-[#e4e2f0] bg-white px-3 py-1 text-[12.5px] font-semibold text-slate-800 hover:border-[#cfcce4] hover:text-slate-900 focus-visible:ring-1 focus-visible:ring-[#5a63df]/40 active:scale-[0.98] dark:border-white/[0.07] dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08]'
        )}
        onClick={onDownloadPdf}
        disabled={isDownloadingPdf || !canDownload}
      >
        {isDownloadingPdf ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {/* Phones keep the icon, so the whole toolbar fits on one line. */}
        <span className="max-sm:sr-only">{isDownloadingPdf ? t('pdfPreparing') : t('pdf')}</span>
      </button>
      {children}
    </div>
  );
}

function creditLabel(language, value) {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function TranslationMessage({ t, status, onRetry }) {
  const name = reportLanguage(t.language).name;
  switch (status) {
    case 'loading':
      return (
        <p className="flex items-center gap-2" role="status">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          {t('translating', { language: name })}
        </p>
      );
    case 'no_credit':
      return <p>{t('noCredit', { cost: creditLabel(t.language, TRANSLATION_CREDIT_COST) })}</p>;
    case 'price_unavailable':
      return (
        <>
          <p>{t('translationUnavailable')}</p>
          <p>{t('feedbackInEnglish')}</p>
        </>
      );
    case 'unavailable':
      return <p>{t('translationUnavailable')}</p>;
    case 'failed':
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>{t('translateFailed')}</p>
          <button type="button" className={TEXT_BUTTON} onClick={onRetry}>
            {t('tryAgain')}
          </button>
        </div>
      );
    default:
      return null;
  }
}

export function LanguageNotice({ t, status, onViewEnglish, saveFailed, ...message }) {
  if (['none', 'ready'].includes(status) && !saveFailed) return null;
  if (status === 'loading' && !saveFailed) {
    return (
      <div className="pointer-events-none sticky top-2 z-10 h-0">
        <div
          className={cn(
            PANEL,
            'mx-auto w-fit px-3 py-2 text-xs text-slate-700 dark:text-slate-200'
          )}
          lang={t.language}
          dir={t.rtl ? 'rtl' : 'ltr'}
        >
          <TranslationMessage t={t} status={status} />
        </div>
      </div>
    );
  }
  const showEnglish = ['no_credit', 'failed', 'unavailable'].includes(status);
  return (
    <section
      className={cn(PANEL, 'space-y-2 p-3 text-[12.5px] text-slate-700 dark:text-slate-200')}
      aria-live="polite"
    >
      {saveFailed && <p>{t('languageSaveFailed')}</p>}
      <TranslationMessage t={t} status={status} {...message} />
      {showEnglish && (
        <button type="button" className={TEXT_BUTTON} onClick={onViewEnglish}>
          {t('viewEnglish')}
        </button>
      )}
    </section>
  );
}
