import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, NUM } from '@/features/dashboard/components/primitives';

export default function CtaSection() {
  return (
    <section className="border-t border-[#e2e5f1] bg-[#f2f4fa] px-5 py-12 dark:border-white/[0.07] dark:bg-[#0f0f12] sm:px-6 md:py-16 lg:px-8">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[24px] border border-[#e0e3f2] bg-white px-6 py-8 dark:border-white/[0.07] dark:bg-[#141418] sm:px-9 sm:py-10 lg:px-12 lg:py-11">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-8 -top-8 h-48 w-48 opacity-45 dark:opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#5a63df 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#5a63df]/20 bg-[#f4f4fd] px-3 py-1 dark:border-[#a3a9ff]/25 dark:bg-[#5a63df]/[0.14]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#a3a9ff]"
                aria-hidden="true"
              />
              <span className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>
                Ready to improve your writing?
              </span>
            </div>

            <h2 className="mt-4 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-[#f4f4f5] sm:text-[2.25rem]">
              Get your next Academic{' '}
              <span className="text-[#5a63df] dark:text-[#a3a9ff]">IELTS writing report.</span>
            </h2>

            <p className="mt-3.5 max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
              Analyze a Task 1 report or Task 2 essay, review all four IELTS writing criteria, and
              use practical feedback to improve your next draft.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#checker"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#5a63df] px-6 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-[#4952ce] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2"
              >
                <span>Analyze my writing</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="#what-you-receive"
                className="inline-flex min-h-[46px] items-center rounded-xl border border-[#e0e3f2] bg-white px-5 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:border-[#5a63df]/40 hover:text-slate-950 dark:border-white/[0.10] dark:bg-[#1b1b21] dark:text-[#d4d4d8] dark:hover:text-white"
              >
                See what you receive
              </a>
            </div>
          </div>

          {/* Right crisp flat indigo summary card */}
          <div className="flex justify-center lg:justify-end">
            <a
              href="#checker"
              className="group block w-full max-w-[380px] overflow-hidden rounded-[20px] border border-[#3e47b8] bg-white text-left transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5a63df]/30 dark:border-[#a3a9ff]/25 dark:bg-[#111115]"
            >
              <span
                className="block bg-[#464fc0] px-6 py-6 text-white dark:bg-[#434cb8]"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Free access
                  </span>
                  <span className={cn(NUM, 'text-[11px] font-medium text-white/80')}>
                    3 free reports
                  </span>
                </span>
                <b className="mt-4 block text-xl font-bold leading-tight tracking-[-0.025em] text-white">
                  Check Your Essay Now
                </b>
                <span className="mt-1.5 block text-[13px] leading-relaxed text-white/85">
                  Task Achievement, Coherence, Lexical Resource &amp; Grammar.
                </span>
                <span className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/15 pt-3.5 text-[11px] font-semibold text-white/95">
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 stroke-[2.5] text-emerald-300"
                      aria-hidden="true"
                    />
                    Band 0–9 estimate
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 stroke-[2.5] text-emerald-300"
                      aria-hidden="true"
                    />
                    Academic Task 1 &amp; 2
                  </span>
                </span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
