import React, { useState } from 'react';
import { Check, Languages, Loader2, Settings } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  IconChip,
  MICRO,
  NUM,
  PANEL,
  TILE,
  WELL,
} from '@/features/dashboard/components/primitives';
import { REPORT_LANGUAGES } from '../../../../../../supabase/functions/_shared/reportLanguages';
import { reportT } from '../reportStrings';
import { reportFontFamily, useReportFonts } from '../useReportFonts';
import { PRIMARY_BUTTON, QUIET_BUTTON } from './reportStyles';

function LanguageOption({ language, selected, onSelect }) {
  const isSelected = selected === language.code;

  return (
    <label
      className={cn(
        TILE,
        'group relative flex min-h-12 cursor-pointer items-center justify-between gap-2 px-3 py-2.5 transition-all duration-150 active:scale-[0.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#5a63df] has-[:focus-visible]:ring-offset-1 dark:has-[:focus-visible]:ring-offset-[#141319]',
        isSelected
          ? 'border-[#5a63df] bg-[#5a63df]/[0.07] text-[#3a41ad] dark:border-[#8f97ff]/70 dark:bg-[#5a63df]/[0.18] dark:text-[#d5d8ff]'
          : 'text-slate-800 hover:border-[#5a63df]/40 hover:bg-[#f7f6fd] dark:text-slate-100 dark:hover:border-[#8f97ff]/35 dark:hover:bg-white/[0.07]'
      )}
    >
      <input
        type="radio"
        name="report-language"
        value={language.code}
        checked={isSelected}
        onChange={() => onSelect(language.code)}
        className="sr-only"
      />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className={cn(
            NUM,
            'inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded px-1 text-[9.5px] font-bold uppercase tracking-wider transition-colors',
            isSelected
              ? 'bg-[#5a63df]/15 text-[#4b53c9] dark:bg-[#8f97ff]/20 dark:text-[#c3c7ff]'
              : 'bg-[#f0eff9] text-slate-500 group-hover:text-slate-700 dark:bg-white/[0.07] dark:text-slate-400 dark:group-hover:text-slate-200'
          )}
          aria-hidden="true"
        >
          {language.code}
        </span>
        <span
          lang={language.code}
          dir={language.rtl ? 'rtl' : 'ltr'}
          className="truncate text-[13.5px] font-bold leading-tight"
        >
          {language.name}
        </span>
      </div>
      <span
        className={cn(
          'flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-all duration-150',
          isSelected
            ? 'border-[#5a63df] bg-[#5a63df] text-white dark:border-[#8f97ff] dark:bg-[#5a63df]'
            : 'border-[#dcd9ec] bg-transparent group-hover:border-[#5a63df]/45 dark:border-white/15 dark:group-hover:border-[#8f97ff]/45'
        )}
        aria-hidden="true"
      >
        {isSelected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
    </label>
  );
}

function LanguageOptionGrid({ selected, saving, onSelect, label }) {
  return (
    <fieldset disabled={saving} className="grid grid-cols-2 gap-2">
      <legend className="sr-only">{label}</legend>
      {REPORT_LANGUAGES.map((language) => (
        <LanguageOption
          key={language.code}
          language={language}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
    </fieldset>
  );
}

function PromptFooter({ selected, saving, t, onConfirm }) {
  return (
    <div className="border-t border-[#eceafa] bg-[#faf9ff]/70 px-4 pb-4 pt-3 sm:px-5 sm:pb-5 dark:border-white/[0.07] dark:bg-white/[0.02]">
      <div
        className={cn(
          WELL,
          'mb-3 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11.5px] font-medium text-[#565d75] dark:text-slate-400'
        )}
      >
        <Settings
          className="h-3.5 w-3.5 shrink-0 text-[#5a63df] dark:text-[#afb5ff]"
          aria-hidden="true"
        />
        <span>{t('promptLater')}</span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <button
          type="button"
          className={cn(PRIMARY_BUTTON, 'flex-1')}
          disabled={saving}
          onClick={() => onConfirm(selected)}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {t(selected === 'en' ? 'promptKeep' : 'promptSave')}
        </button>
        {selected !== 'en' && (
          <button
            type="button"
            className={cn(QUIET_BUTTON, 'min-h-[42px]')}
            disabled={saving}
            onClick={() => onConfirm('en')}
          >
            {t('promptKeep')}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Asked before the first report. The wording follows the language being considered.
 */
export function LanguagePromptDialog({ onChoose, saveFailed, open = true }) {
  const [selected, setSelected] = useState('en');
  const [saving, setSaving] = useState(false);
  const t = reportT(selected);
  useReportFonts(selected);

  const confirm = async (language) => {
    setSaving(true);
    try {
      await onChoose(language);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open}>
      <DialogContent
        className={cn(
          PANEL,
          'motion-reduce:animate-none! max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-[460px] gap-0 overflow-y-auto rounded-2xl p-0 shadow-none'
        )}
        lang={selected}
        dir={t.rtl ? 'rtl' : 'ltr'}
        style={{ fontFamily: reportFontFamily(selected) }}
        hideClose
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        {/* Header */}
        <div className="border-b border-[#eceafa] px-4 pb-3.5 pt-4 sm:px-5 sm:pt-5 dark:border-white/[0.07]">
          <div className="flex items-start gap-3">
            <IconChip icon={Languages} tone="accent" size="md" className="mt-0.5 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#afb5ff]')}>
                {t('reportLanguage')}
              </p>
              <DialogTitle className="text-[17px] font-extrabold leading-snug tracking-[-0.015em] text-[#12142b] dark:text-white">
                {t('promptTitle')}
              </DialogTitle>
            </div>
          </div>
          <DialogDescription className="mt-2.5 text-[13px] leading-relaxed text-[#565d75] dark:text-slate-300">
            {t('promptBody')}
          </DialogDescription>
        </div>

        {/* Language Grid */}
        <div className="px-4 py-3.5 sm:px-5 sm:py-4">
          <LanguageOptionGrid
            selected={selected}
            saving={saving}
            onSelect={setSelected}
            label={t('reportLanguage')}
          />

          {saveFailed && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[rgb(var(--signal-fault)/0.35)] bg-[rgb(var(--signal-fault)/0.08)] px-3 py-2 text-[12px] font-semibold text-[rgb(var(--signal-fault))]"
            >
              {t('languageSaveFailed')}
            </p>
          )}
        </div>

        <PromptFooter selected={selected} saving={saving} t={t} onConfirm={confirm} />
      </DialogContent>
    </Dialog>
  );
}
