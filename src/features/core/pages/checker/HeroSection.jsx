import React from 'react';
import { ArrowRight, BarChart3, Check } from 'lucide-react';
import { m } from 'framer-motion';
import { cn } from '@/lib/cn';
import { MICRO, NUM } from '@/features/dashboard/components/primitives';
import CheckerWorkspace from './CheckerWorkspace';
import TrustBadges from './TrustBadges';
import WhatYouReceiveSection from './WhatYouReceiveSection';

const EASE_OUT = [0.23, 1, 0.32, 1];

export default function HeroSection({ user, authLoading }) {
  return (
    <>
      <section
        className="relative overflow-hidden border-b border-[#e2e5f1] bg-[#f5f6fc] pb-10 pt-24 dark:border-white/[0.07] dark:bg-[#0b0b0e] sm:pb-12 sm:pt-28"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(74,83,209,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(74,83,209,0.045) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_.92fr]">
            <HeroCopy />
            <HeroVisual />
          </div>

          <div className="mt-10">
            <CheckerWorkspace user={user} authLoading={authLoading} />
          </div>
        </div>
      </section>

      <TrustBadges />
      <WhatYouReceiveSection />
    </>
  );
}

/** Left-column hero copy block. */
function HeroCopy() {
  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className="max-w-2xl"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-[#5a63df]/20 bg-white px-3 py-1 dark:border-white/[0.10] dark:bg-[#141418]">
        <span
          className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#a3a9ff]"
          aria-hidden="true"
        />
        <span className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>Free AI feedback</span>
      </div>

      <h1 className="mt-5 text-[2.2rem] font-bold leading-[1.06] tracking-[-0.035em] text-slate-950 dark:text-[#f4f4f5] sm:text-[2.9rem] lg:text-[3.2rem]">
        IELTS Writing Checker
        <span className="mt-1 block text-[#5a63df] dark:text-[#a3a9ff]">
          Write better. Score higher.
        </span>
      </h1>

      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600 dark:text-[#a1a1aa] sm:text-base">
        Paste your Academic IELTS Task 1 report or Task 2 essay, then get an estimated band score
        and detailed feedback across all four writing criteria.
      </p>

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2.5 text-[13px] font-semibold text-slate-700 dark:text-[#d4d4d8]">
        {['3 free feedback reports', 'Task 1 & Task 2', '4-criterion feedback'].map((item) => (
          <span key={item} className="inline-flex items-center gap-2">
            <span className="grid h-4.5 w-4.5 place-items-center rounded-full bg-[#5a63df]/12 text-[#5a63df] dark:bg-[#5a63df]/25 dark:text-[#a3a9ff]">
              <Check className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
            </span>
            {item}
          </span>
        ))}
      </div>

      <div className="mt-7 flex flex-wrap gap-3">
        <a
          href="#checker"
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#5a63df] px-6 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-[#4952ce] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2"
        >
          Check my writing <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <a
          href="#what-you-receive"
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#e0e3f2] bg-white px-6 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:border-[#5a63df]/40 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/[0.10] dark:bg-[#141418] dark:text-[#d4d4d8] dark:hover:text-white"
        >
          See sample feedback
        </a>
      </div>
    </m.div>
  );
}

/** Right-column framed hero visual with restrained Learner Panel overlays. */
function HeroVisual() {
  return (
    <m.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.06 }}
      className="relative mx-auto w-full max-w-2xl pb-6"
    >
      <div className="overflow-hidden rounded-2xl border border-[#e0e3f2] bg-white p-2 dark:border-white/[0.10] dark:bg-[#141418]">
        <img
          src="/ielts-hero-student.webp"
          alt="Student practising Academic IELTS writing with a laptop and notebook"
          className="aspect-[16/10] w-full rounded-xl object-cover"
          width="1200"
          height="900"
        />
      </div>

      {/* Bottom report summary strip */}
      <div className="absolute -bottom-1 left-1/2 flex w-[90%] -translate-x-1/2 items-center justify-between gap-4 rounded-xl border border-[#e0e3f2] bg-white px-4 py-3 dark:border-white/[0.10] dark:bg-[#141418]">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#e0e3f2] bg-[#f4f4fd] text-[#5a63df] dark:border-[#a3a9ff]/25 dark:bg-[#5a63df]/[0.14] dark:text-[#a3a9ff]">
            <BarChart3 className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <p className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}>Example report</p>
            <p className="mt-0.5 text-[13px] font-semibold text-slate-900 dark:text-[#f4f4f5]">
              4 criterion scores + next steps
            </p>
          </div>
        </div>
        <span
          className={cn(
            NUM,
            'rounded-lg border border-[#5a63df]/20 bg-[#f4f4fd] px-2.5 py-1 text-base font-bold text-[#5a63df] dark:border-[#a3a9ff]/25 dark:bg-[#5a63df]/[0.14] dark:text-[#a3a9ff]'
          )}
        >
          7.0
        </span>
      </div>
    </m.div>
  );
}
