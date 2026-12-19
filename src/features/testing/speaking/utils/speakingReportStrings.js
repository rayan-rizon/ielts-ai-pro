import { reportT } from '@/features/testing/writing/report/reportStrings';

const keys = [
  'report',
  'result',
  'examiner',
  'fluency',
  'pronunciation',
  'answers',
  'youSaid',
  'tryAgainAnswer',
  'fullAnswer',
  'practice',
  'betterWords',
];
const detail = {
  en: ['A stronger answer', 'Why it works', 'Examiner note'],
  bn: ['আরও ভালো উত্তর', 'কেন এটি কার্যকর', 'পরীক্ষকের মন্তব্য'],
  id: ['Jawaban yang lebih baik', 'Mengapa ini efektif', 'Catatan penguji'],
  hi: ['बेहतर उत्तर', 'यह क्यों प्रभावी है', 'परीक्षक की टिप्पणी'],
  uz: ['Kuchliroq javob', 'Nega bu samarali', 'Imtihon oluvchining izohi'],
  ru: ['Более сильный ответ', 'Почему это работает', 'Замечание экзаменатора'],
  ur: ['ایک بہتر جواب', 'یہ مؤثر کیوں ہے', 'ممتحن کا تبصرہ'],
  fa: ['پاسخ قوی‌تر', 'چرا مؤثر است', 'یادداشت ممتحن'],
  de: ['Eine stärkere Antwort', 'Warum sie funktioniert', 'Anmerkung des Prüfers'],
};
const detailKeys = ['strongerAnswer', 'whyItWorks', 'examinerNote'];

const copy = {
  en: [
    'Speaking report',
    'Your speaking result',
    'What the examiner noticed',
    'Fluency and Coherence',
    'Pronunciation',
    'Your answers',
    'You said',
    'Answer it again',
    'See full feedback for this answer',
    'Practise next',
    'Better words',
  ],
  bn: [
    'স্পিকিং রিপোর্ট',
    'আপনার স্পিকিং ফলাফল',
    'পরীক্ষক যা লক্ষ্য করেছেন',
    'সাবলীলতা ও বক্তব্যের সংযোগ',
    'উচ্চারণ',
    'আপনার উত্তরগুলো',
    'আপনি বলেছেন',
    'আবার উত্তর দিন',
    'এই উত্তরের পূর্ণ ফিডব্যাক দেখুন',
    'এরপর অনুশীলন করুন',
    'আরও ভালো শব্দ',
  ],
  id: [
    'Laporan Speaking',
    'Hasil Speaking Anda',
    'Catatan penguji',
    'Kelancaran dan Koherensi',
    'Pelafalan',
    'Jawaban Anda',
    'Anda mengatakan',
    'Jawab lagi',
    'Lihat umpan balik lengkap untuk jawaban ini',
    'Latihan berikutnya',
    'Pilihan kata yang lebih baik',
  ],
  hi: [
    'स्पीकिंग रिपोर्ट',
    'आपका स्पीकिंग परिणाम',
    'परीक्षक ने क्या देखा',
    'प्रवाह और सुसंगति',
    'उच्चारण',
    'आपके उत्तर',
    'आपने कहा',
    'फिर से उत्तर दें',
    'इस उत्तर पर पूरी प्रतिक्रिया देखें',
    'आगे का अभ्यास',
    'बेहतर शब्द',
  ],
  uz: [
    'Speaking hisoboti',
    'Speaking natijangiz',
    'Imtihon oluvchining kuzatuvi',
    'Ravonlik va izchillik',
    'Talaffuz',
    'Javoblaringiz',
    'Siz aytdingiz',
    'Qayta javob bering',
    'Bu javob boʻyicha toʻliq fikrlarni koʻring',
    'Keyingi mashqlar',
    'Yaxshiroq soʻzlar',
  ],
  ru: [
    'Отчёт по Speaking',
    'Ваш результат Speaking',
    'Что отметил экзаменатор',
    'Беглость и связность',
    'Произношение',
    'Ваши ответы',
    'Вы сказали',
    'Ответить ещё раз',
    'Посмотреть полный разбор ответа',
    'Что практиковать дальше',
    'Более подходящие слова',
  ],
  ur: [
    'اسپیکنگ رپورٹ',
    'آپ کا اسپیکنگ نتیجہ',
    'ممتحن نے کیا دیکھا',
    'روانی اور ربط',
    'تلفظ',
    'آپ کے جواب',
    'آپ نے کہا',
    'دوبارہ جواب دیں',
    'اس جواب پر مکمل رائے دیکھیں',
    'اگلی مشق',
    'بہتر الفاظ',
  ],
  fa: [
    'گزارش اسپیکینگ',
    'نتیجهٔ اسپیکینگ شما',
    'آنچه ممتحن مشاهده کرد',
    'روانی و انسجام',
    'تلفظ',
    'پاسخ‌های شما',
    'شما گفتید',
    'دوباره پاسخ دهید',
    'بازخورد کامل این پاسخ را ببینید',
    'تمرین‌های بعدی',
    'واژه‌های بهتر',
  ],
  de: [
    'Speaking-Bericht',
    'Ihr Speaking-Ergebnis',
    'Was dem Prüfer aufgefallen ist',
    'Sprachfluss und Kohärenz',
    'Aussprache',
    'Ihre Antworten',
    'Sie haben gesagt',
    'Noch einmal beantworten',
    'Vollständiges Feedback zu dieser Antwort ansehen',
    'Als Nächstes üben',
    'Bessere Wörter',
  ],
};

const dictionaries = Object.fromEntries(
  Object.entries(copy).map(([language, values]) => [
    language,
    Object.fromEntries(
      [...keys, ...detailKeys].map((key, index) => [key, [...values, ...detail[language]][index]])
    ),
  ])
);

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
