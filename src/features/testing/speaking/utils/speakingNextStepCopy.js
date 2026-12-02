import { speakingCriterionT, speakingReportT } from './speakingReportStrings';

const copy = {
  bn: {
    off_topic: [
      'আগে প্রশ্নের সরাসরি উত্তর দিন',
      'প্রশ্নের মূল বিষয়টি দিয়ে উত্তর শুরু করুন। তারপর সেই বিষয়েই আরও কিছু বলুন। ইংরেজি ভালো হলেও বিষয়ের বাইরে চলে গেলে স্কোর কমতে পারে।',
      '{count}টি উত্তরে প্রশ্নের সরাসরি উত্তর দেওয়া হয়নি।',
    ],
    too_short: [
      'উত্তরগুলো আরও বিস্তারিত করুন',
      'প্রথমে উত্তর দিন, তারপর কারণ বলুন এবং নিজের জীবনের একটি উদাহরণ দিন। প্রথম অংশে প্রায় ২০ সেকেন্ড, দ্বিতীয় অংশে প্রায় ২ মিনিট এবং তৃতীয় অংশে অন্তত ৪০ সেকেন্ড বলার চেষ্টা করুন।',
      'আপনার {total}টি উত্তরের মধ্যে {count}টি নির্ধারিত দৈর্ঘ্যের চেয়ে ছোট ছিল।',
    ],
    grammar: [
      'বারবার হওয়া ভুলগুলো ঠিক করুন',
      'প্রতিটি উত্তরের নিচে ভুল ও সংশোধন দেখুন। সংশোধিত বাক্যগুলো কয়েকবার জোরে বলুন। যে ভুলগুলো ঘুরেফিরে করেন, সেগুলো আগে ঠিক করুন।',
      '{count}টি উত্তরে {corrections}টি সংশোধন রয়েছে।',
    ],
    no_reason: [
      'উত্তরের সঙ্গে কারণও বলুন',
      'উত্তর দেওয়ার পর কেন এমন মনে করেন, তা বলুন। শুরু করতে “because…” বা “the reason is…” ব্যবহার করতে পারেন।',
      '{count}টি উত্তরে কোনো কারণ দেওয়া হয়নি।',
    ],
    no_example: [
      'একটি বাস্তব উদাহরণ দিন',
      'কারণ বলার পর নিজের জীবন থেকে কোনো ব্যক্তি, স্থান বা ঘটনার উদাহরণ দিন। নির্দিষ্ট উদাহরণে আপনার বক্তব্য আরও স্পষ্ট হয়।',
      '{count}টি উত্তরে কোনো উদাহরণ ছিল না।',
    ],
    vocabulary: [
      'আরও নির্দিষ্ট শব্দ ব্যবহার করুন',
      '“good”, “nice” বা “thing”-এর মতো সাধারণ শব্দের বদলে আপনি ঠিক কী বোঝাতে চান, তার উপযুক্ত শব্দ বেছে নিন। নিচের উন্নত উত্তরগুলো দেখুন।',
      '{count}টি উত্তরে খুব সাধারণ শব্দ ব্যবহার করা হয়েছে।',
    ],
    pronunciation: [
      'কিছু ধ্বনি আরও স্পষ্ট করে বলুন',
      'কয়েকটি ধ্বনির উচ্চারণের কারণে কিছু শব্দ বুঝতে অসুবিধা হয়েছে। প্রথমে কাছাকাছি উচ্চারণের শব্দজোড়া দিয়ে, তারপর পুরো বাক্যে অনুশীলন করুন।',
      'যে ধ্বনিগুলো অনুশীলন করবেন: {sounds}।',
    ],
    general: ['', '', 'আপনার সবচেয়ে কম স্কোরের ক্ষেত্র: {criterion}।'],
    lengthWords:
      'আপনার {total}টি উত্তরের মধ্যে {count}টি সংশ্লিষ্ট অংশের লক্ষ্যমাত্রার চেয়ে কম শব্দে দেওয়া হয়েছিল।',
  },
  id: {
    off_topic: [
      'Jawab inti pertanyaan terlebih dahulu',
      'Mulai dengan menjawab inti pertanyaan. Lalu kembangkan poin itu. Jawaban yang melenceng dari topik dapat menurunkan skor, meski bahasa Inggris Anda baik.',
      '{count} jawaban tidak menjawab inti pertanyaan.',
    ],
    too_short: [
      'Kembangkan jawaban Anda',
      'Berikan jawaban, jelaskan alasannya, lalu beri contoh dari pengalaman Anda. Usahakan berbicara sekitar 20 detik di Bagian 1, sekitar 2 menit di Bagian 2, dan setidaknya 40 detik di Bagian 3.',
      '{count} dari {total} jawaban Anda lebih pendek dari target.',
    ],
    grammar: [
      'Perbaiki kesalahan yang sering terulang',
      'Lihat kesalahan dan koreksinya di bawah setiap jawaban. Ucapkan kalimat yang sudah diperbaiki beberapa kali. Utamakan kesalahan yang sering Anda ulangi.',
      'Ada {corrections} koreksi dalam {count} jawaban.',
    ],
    no_reason: [
      'Sertakan alasan dalam jawaban',
      'Setelah menjawab, jelaskan alasannya. Anda bisa mulai dengan “because…” atau “the reason is…”.',
      '{count} jawaban tidak menyertakan alasan.',
    ],
    no_example: [
      'Berikan satu contoh nyata',
      'Setelah menjelaskan alasan, tambahkan contoh dari pengalaman Anda, seperti tempat, waktu, atau orang. Detail yang konkret membuat jawaban lebih jelas.',
      '{count} jawaban tidak menyertakan contoh.',
    ],
    vocabulary: [
      'Pilih kata yang lebih tepat',
      'Ganti kata umum seperti “good”, “nice”, atau “thing” dengan kata yang paling tepat untuk maksud Anda. Lihat contoh jawaban yang lebih baik di bawah.',
      '{count} jawaban menggunakan kata yang terlalu umum.',
    ],
    pronunciation: [
      'Ucapkan beberapa bunyi dengan lebih jelas',
      'Beberapa bunyi membuat kata sulit dipahami. Latih dengan pasangan kata yang bunyinya mirip, lalu gunakan dalam kalimat lengkap.',
      'Bunyi yang perlu dilatih: {sounds}.',
    ],
    general: ['', '', 'Kriteria dengan skor terendah Anda: {criterion}.'],
    lengthWords:
      '{count} dari {total} jawaban Anda tidak mencapai target jumlah kata untuk bagian tersebut.',
  },
};

function formatValue(value, language) {
  return typeof value === 'number' ? value.toLocaleString(language) : String(value);
}

export function localizeSpeakingNextStep(fix, language, values = {}) {
  const strings = copy[language];
  if (!strings) return fix;

  const [title, body, evidence] = strings[fix.issue];
  const template =
    values.basis === 'words' && fix.issue === 'too_short' ? strings.lengthWords : evidence;
  const t = speakingReportT(language);
  const substitutions = {
    ...values,
    criterion: speakingCriterionT(t, fix.criterion, ''),
  };
  return {
    ...fix,
    title: title || fix.title,
    body: body || fix.body,
    evidence: fix.evidence
      ? template.replace(/\{(\w+)\}/g, (_, key) => formatValue(substitutions[key], language))
      : '',
  };
}
