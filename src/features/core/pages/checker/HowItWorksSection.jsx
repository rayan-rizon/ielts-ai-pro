import React from 'react';
import { Check, CheckCircle2, ClipboardPaste, PenLine } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, NUM } from '@/features/dashboard/components/primitives';

const STEPS = [
  {
    num: '01',
    Icon: ClipboardPaste,
    title: 'Paste your essay',
    text: 'Add your IELTS Writing Task 1 or Task 2 response (150+ words).',
  },
  {
    num: '02',
    Icon: PenLine,
    title: 'Get AI feedback',
    text: 'We analyze your writing across all four official assessment criteria.',
  },
  {
    num: '03',
    Icon: CheckCircle2,
    title: 'Improve your draft',
    text: 'Review inline suggestions, fix recurring errors, and score higher.',
  },
];

const FEATURES = [
  'Instant, detailed feedback in seconds',
  'Covers all 4 IELTS Writing assessment criteria',
  'Highlights grammar, vocabulary & structure mistakes',
  'Built for self-study and exam preparation',
  '3 free feedback reports with simple sign-up',
];

export default function HowItWorksSection() {
  return (
    <section className="border-t border-[#e2e5f1] bg-[#f2f4fa] py-14 dark:border-white/[0.07] dark:bg-[#0f0f12] sm:py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl border border-[#e0e3f2] bg-white dark:border-white/[0.08] dark:bg-[#141418]">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
            <div className="p-6 sm:p-8 lg:border-r lg:border-[#e4e2f0] lg:p-10 dark:lg:border-white/[0.07]">
              <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>Step by step</p>
              <h2 className="mt-2.5 text-2xl font-bold tracking-[-0.025em] text-slate-950 dark:text-[#f4f4f5] sm:text-3xl">
                How it works
              </h2>

              <div className="mt-7 grid gap-4 md:grid-cols-3">
                {STEPS.map(({ num, Icon, title, text }) => (
                  <article
                    key={num}
                    className="flex flex-col rounded-xl border border-[#e4e2f0] bg-[#fbfbfe] p-5 dark:border-white/[0.07] dark:bg-[#1b1b21]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e0e3f2] bg-white text-[#5a63df] dark:border-white/[0.08] dark:bg-[#141418] dark:text-[#a3a9ff]">
                        <Icon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                      </span>
                      <span
                        className={cn(NUM, 'text-xs font-bold text-slate-400 dark:text-[#71717a]')}
                      >
                        {num}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-slate-950 dark:text-[#f4f4f5]">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
                      {text}
                    </p>
                  </article>
                ))}
              </div>
            </div>

            <aside className="flex flex-col justify-center bg-[#fbfbfe] p-6 dark:bg-[#111115] sm:p-8 lg:p-10">
              <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>Why use it</p>
              <h2 className="mt-2.5 text-xl font-bold tracking-[-0.025em] text-slate-950 dark:text-[#f4f4f5] sm:text-2xl">
                Built for focused exam practice
              </h2>

              <ul className="mt-6 space-y-3.5">
                {FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full bg-[#5a63df]/12 text-[#5a63df] dark:bg-[#5a63df]/25 dark:text-[#a3a9ff]">
                      <Check className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
                    </span>
                    <span className="text-[13px] font-medium leading-snug text-slate-700 dark:text-[#d4d4d8]">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
