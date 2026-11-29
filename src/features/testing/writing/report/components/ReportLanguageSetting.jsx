import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  MUTED,
  NUM,
  PANEL,
  PanelTitle,
  WELL,
} from '@/features/dashboard/components/primitives.jsx';
import { REPORT_LANGUAGES } from '../../../../../../supabase/functions/_shared/reportLanguages';
import { reportT } from '../reportStrings';
import { reportFontFamily, useReportFonts } from '../useReportFonts';
import { useReportLanguage } from '../useReportLanguage';
import { PRIMARY_BUTTON } from './reportStyles';

function ReportLanguageControls({ selected, changed, state, onSelect, onSave }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={selected} onValueChange={onSelect}>
        <SelectTrigger
          aria-label="Report language"
          className={cn(
            'h-10 w-full sm:w-[220px] rounded-lg border border-[#e4e2f0] bg-[#fbfbfe] px-3 text-sm font-bold text-slate-900 shadow-none transition-colors duration-150 hover:border-[#5a63df]/40 hover:bg-white cursor-pointer dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:hover:border-[#8f97ff]/35 dark:hover:bg-white/[0.07] focus:outline-none focus:ring-0 focus-visible:border-[#5a63df]/60 focus-visible:ring-1 focus-visible:ring-[#5a63df]/35'
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-lg border-[#e4e2f0] bg-white p-1 shadow-xs dark:border-white/10 dark:bg-[#16151c]">
          {REPORT_LANGUAGES.map((option) => (
            <SelectItem
              key={option.code}
              value={option.code}
              className="cursor-pointer rounded-md py-1.5 pl-2.5 pr-8 text-[13.5px] font-bold text-slate-800 focus:bg-[#5a63df]/8 focus:text-[#3a41ad] dark:text-slate-100 dark:focus:bg-[#5a63df]/20 dark:focus:text-[#c3c7ff]"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className={cn(
                    NUM,
                    'inline-flex h-5 min-w-6 items-center justify-center rounded bg-[#5a63df]/10 px-1 text-[9.5px] font-bold uppercase tracking-wider text-[#4b53c9] dark:bg-[#8f97ff]/18 dark:text-[#afb5ff]'
                  )}
                  aria-hidden="true"
                >
                  {option.code}
                </span>
                <span lang={option.code} dir={option.rtl ? 'rtl' : 'ltr'}>
                  {option.name}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <button
        type="button"
        className={cn(PRIMARY_BUTTON, 'min-h-10 h-10 rounded-lg')}
        onClick={onSave}
        disabled={!changed || state === 'saving'}
      >
        {state === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        Save language
      </button>
    </div>
  );
}

function ReportLanguageMessages({ state, selected, preview }) {
  return (
    <>
      <p
        data-testid="report-language-preview"
        lang={selected}
        dir={preview.rtl ? 'rtl' : 'ltr'}
        style={{ fontFamily: reportFontFamily(selected) }}
        className={cn(
          WELL,
          'mt-2.5 rounded-lg border border-[#eceafa] px-3 py-2 text-[12px] font-medium leading-snug text-slate-600 dark:border-white/[0.06] dark:text-slate-300'
        )}
      >
        {preview('settingsLanguageHelp')}
      </p>
      <div aria-live="polite">
        {state === 'saved' && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[rgb(var(--signal-ok))]">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Report language saved.
          </p>
        )}
      </div>
      {state === 'failed' && (
        <p role="alert" className="mt-2 text-xs font-bold text-[rgb(var(--signal-fault))]">
          {reportT('en')('languageSaveFailed')}
        </p>
      )}
    </>
  );
}

/**
 * The report language in profile settings. It has its own save so choosing a
 * language never triggers the goal save (which rebuilds paid study plans).
 */
export function ReportLanguageSetting() {
  const { language, choose } = useReportLanguage();
  const [draft, setDraft] = useState(null);
  const [state, setState] = useState('idle');
  const selected = draft ?? language;
  const preview = reportT(selected);
  useReportFonts(selected);
  // After a failed save the choice must stay saveable.
  const changed = selected !== language || state === 'failed';

  const save = async () => {
    setState('saving');
    const saved = await choose(selected);
    setState(saved ? 'saved' : 'failed');
    setDraft(saved ? null : selected);
  };

  return (
    <div className={cn(PANEL, 'p-4 sm:p-5')}>
      <PanelTitle label="Report language" accent />
      <p className={cn('-mt-2 mb-3 text-xs font-medium', MUTED)}>
        Default feedback language for future Writing
        {import.meta.env.VITE_SPEAKING_REPORT_TRANSLATION === 'on' ? ' and Speaking' : ''} reports.
      </p>
      <ReportLanguageControls
        selected={selected}
        changed={changed}
        state={state}
        onSelect={(value) => {
          setDraft(value);
          setState('idle');
        }}
        onSave={save}
      />
      <ReportLanguageMessages state={state} selected={selected} preview={preview} />
    </div>
  );
}
