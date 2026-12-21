import { REPORT_LANGUAGES } from '../../../../../supabase/functions/_shared/reportLanguages';
// Local examples only. Switching the preview never requests a translation or changes account settings.
export const tips = {
  en: 'Give a specific example to support your idea.',
  bn: 'আপনার বক্তব্যের পক্ষে একটি নির্দিষ্ট উদাহরণ দিন।',
  id: 'Berikan contoh konkret untuk mendukung gagasan Anda.',
  hi: 'अपने विचार के समर्थन में एक ठोस उदाहरण दें।',
  uz: 'Fikringizni aniq misol bilan asoslang.',
  ru: 'Подкрепите свою мысль конкретным примером.',
  ur: 'اپنی بات کی تائید میں ایک واضح مثال دیں۔',
  fa: 'برای پشتیبانی از نظر خود یک مثال مشخص بزنید.',
  de: 'Stütze deine Idee mit einem konkreten Beispiel.',
};
export const previewLanguages = REPORT_LANGUAGES.filter(({ code }) => tips[code]);
