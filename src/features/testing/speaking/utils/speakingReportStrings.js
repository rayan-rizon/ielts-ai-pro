import { reportT } from '@/features/testing/writing/report/reportStrings';

/** Words only the Speaking report uses; everything else comes from the Writing report's. */
const dictionaries = {
  en: {
    report: 'Speaking report',
    fluency: 'Fluency and Coherence',
    pronunciation: 'Pronunciation',
    toDashboard: 'Back to dashboard',
    anotherTest: 'Take another speaking test',
  },
  bn: {
    report: 'স্পিকিং রিপোর্ট',
    fluency: 'সাবলীলতা ও বক্তব্যের সংযোগ',
    pronunciation: 'উচ্চারণ',
    toDashboard: 'ড্যাশবোর্ডে ফিরে যান',
    anotherTest: 'আরেকটি স্পিকিং পরীক্ষা দিন',
  },
  id: {
    report: 'Laporan Speaking',
    fluency: 'Kelancaran dan Koherensi',
    pronunciation: 'Pelafalan',
    toDashboard: 'Kembali ke dasbor',
    anotherTest: 'Ikuti tes speaking lagi',
  },
  hi: {
    report: 'स्पीकिंग रिपोर्ट',
    fluency: 'प्रवाह और सुसंगति',
    pronunciation: 'उच्चारण',
    toDashboard: 'डैशबोर्ड पर वापस जाएँ',
    anotherTest: 'एक और स्पीकिंग टेस्ट दें',
  },
  uz: {
    report: 'Speaking hisoboti',
    fluency: 'Ravonlik va izchillik',
    pronunciation: 'Talaffuz',
    toDashboard: 'Boshqaruv paneliga qaytish',
    anotherTest: 'Yana bir speaking testini topshirish',
  },
  ru: {
    report: 'Отчёт по Speaking',
    fluency: 'Беглость и связность',
    pronunciation: 'Произношение',
    toDashboard: 'Вернуться на главную',
    anotherTest: 'Пройти ещё один тест Speaking',
  },
  ur: {
    report: 'اسپیکنگ رپورٹ',
    fluency: 'روانی اور ربط',
    pronunciation: 'تلفظ',
    toDashboard: 'ڈیش بورڈ پر واپس جائیں',
    anotherTest: 'ایک اور اسپیکنگ ٹیسٹ دیں',
  },
  fa: {
    report: 'گزارش اسپیکینگ',
    fluency: 'روانی و انسجام',
    pronunciation: 'تلفظ',
    toDashboard: 'بازگشت به داشبورد',
    anotherTest: 'یک آزمون اسپیکینگ دیگر بدهید',
  },
  de: {
    report: 'Speaking-Bericht',
    fluency: 'Sprachfluss und Kohärenz',
    pronunciation: 'Aussprache',
    toDashboard: 'Zurück zum Dashboard',
    anotherTest: 'Noch einen Speaking-Test machen',
  },
};

// One word where the language joins "overall" and "band"; elsewhere the two shared labels.
const OVERALL_BAND = { en: 'Overall Band', de: 'Gesamtband' };

export function speakingReportT(language) {
  const shared = reportT(language);
  const overallBand =
    OVERALL_BAND[shared.language] ?? `${shared('ladderOverall')} ${shared('bandLabel')}`;
  return (key, values) =>
    key === 'overallBand'
      ? overallBand
      : (dictionaries[shared.language][key] ?? shared(key, values));
}

const criteria = {
  fluency: 'fluency',
  lexical: 'criterionVocabulary',
  grammar: 'criterionGrammar',
  pronunciation: 'pronunciation',
};

export function speakingCriterionT(t, criterion, fallback) {
  return criteria[criterion] ? t(criteria[criterion]) : fallback;
}
