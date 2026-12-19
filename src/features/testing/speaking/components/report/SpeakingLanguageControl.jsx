import React from 'react';
import { reportLanguage } from '../../../../../../supabase/functions/_shared/reportLanguages';
import { ReportLanguagePicker } from '@/features/testing/writing/report/components/ReportToolbar';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { TEXT_BUTTON } from './reportStyles';

const CREDIT_NOTE = {
  en: 'A new translation may use {cost} Speaking credits.',
  bn: 'নতুন অনুবাদে {cost} স্পিকিং ক্রেডিট লাগতে পারে।',
  id: 'Terjemahan baru dapat menggunakan {cost} kredit Speaking.',
  hi: 'नए अनुवाद में {cost} स्पीकिंग क्रेडिट लग सकते हैं।',
  uz: 'Yangi tarjima uchun {cost} Speaking krediti sarflanishi mumkin.',
  ru: 'Новый перевод может стоить {cost} кредита Speaking.',
  ur: 'نئے ترجمے پر {cost} اسپیکنگ کریڈٹس خرچ ہو سکتے ہیں۔',
  fa: 'ترجمهٔ جدید ممکن است {cost} اعتبار اسپیکینگ مصرف کند.',
  de: 'Eine neue Übersetzung kann {cost} Speaking-Credits kosten.',
};

const NO_CREDIT = {
  en: 'You need {cost} Speaking credits to create this translation.',
  bn: 'এই অনুবাদের জন্য {cost} স্পিকিং ক্রেডিট দরকার।',
  id: 'Anda membutuhkan {cost} kredit Speaking untuk membuat terjemahan ini.',
  hi: 'इस अनुवाद के लिए आपको {cost} स्पीकिंग क्रेडिट चाहिए।',
  uz: 'Bu tarjima uchun {cost} Speaking krediti kerak.',
  ru: 'Для этого перевода нужно {cost} кредита Speaking.',
  ur: 'اس ترجمے کے لیے {cost} اسپیکنگ کریڈٹس درکار ہیں۔',
  fa: 'برای این ترجمه به {cost} اعتبار اسپیکینگ نیاز دارید.',
  de: 'Sie benötigen {cost} Speaking-Credits, um diese Übersetzung zu erstellen.',
};

export function SpeakingLanguageControl({ translation }) {
  const { pickerLanguage: language, onChange } = translation;
  const t = reportT(language);
  const cost = new Intl.NumberFormat(language, { minimumFractionDigits: 2 }).format(0.15);
  return (
    <div lang={language} dir={t.rtl ? 'rtl' : 'ltr'}>
      <ReportLanguagePicker
        t={t}
        onLanguageChange={onChange}
        creditNote={CREDIT_NOTE[language].replace('{cost}', cost)}
      />
    </div>
  );
}

export function SpeakingTranslationNotice({ translation }) {
  const { language, status, onChange, onRetry } = translation;
  if (status === 'none' || status === 'ready') return null;
  const t = reportT(language);
  if (status === 'loading') {
    return (
      <div className="pointer-events-none sticky top-2 z-10 col-span-12 h-0">
        <p
          className={cn(PANEL, 'mx-auto w-fit px-3 py-2 text-xs')}
          role="status"
          lang={language}
          dir={t.rtl ? 'rtl' : 'ltr'}
        >
          {t('translating', { language: reportLanguage(language).name })}
        </p>
      </div>
    );
  }
  const note =
    status === 'no_credit'
      ? NO_CREDIT[language].replace(
          '{cost}',
          new Intl.NumberFormat(language, { minimumFractionDigits: 2 }).format(0.15)
        )
      : t(status === 'failed' ? 'translateFailed' : 'translationUnavailable');
  return (
    <div
      className="col-span-12 flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[#e4e2f0] px-3 py-2 text-xs dark:border-white/[0.07]"
      role="status"
      lang={language}
      dir={t.rtl ? 'rtl' : 'ltr'}
    >
      <span>{note}</span>
      {status !== 'credit_required' && status !== 'no_credit' && (
        <button type="button" className={TEXT_BUTTON} onClick={onRetry}>
          {t('tryAgain')}
        </button>
      )}
      <button type="button" className={TEXT_BUTTON} onClick={() => onChange('en')}>
        {t('viewEnglish')}
      </button>
    </div>
  );
}
