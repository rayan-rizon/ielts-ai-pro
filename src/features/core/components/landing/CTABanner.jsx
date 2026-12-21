import React from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, Headphones, Mic, PenLine } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, NUM } from '@/features/dashboard/components/primitives';
import { SoftSection } from './LandingSection';

const STEPS = [
  { num: '01', label: 'Set your goal', detail: 'Pick your target band.' },
  { num: '02', label: 'Practice smart', detail: 'Timed mocks & AI review.' },
  { num: '03', label: 'Fix what matters', detail: 'Clear criterion next steps.' },
];

const SKILLS = [
  { code: 'R', label: 'Reading', Icon: BookOpen },
  { code: 'L', label: 'Listening', Icon: Headphones },
  { code: 'W', label: 'Writing', Icon: PenLine },
  { code: 'S', label: 'Speaking', Icon: Mic },
];

const EASE_OUT = [0.23, 1, 0.32, 1];

export default function CTABanner({ handlePrimaryCta, viewport }) {
  const reduceMotion = useReducedMotion();

  return (
    <SoftSection className="bg-[#f2f4fa] py-10 dark:bg-[#0f0f12] md:py-14 lg:py-16">
      <div className="relative z-10 mx-auto max-w-[1220px] px-5 md:px-8">
        <m.div
          initial={{ opacity: 0, y: reduceMotion ? 0 : 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewport}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          className="relative overflow-hidden rounded-[22px] border border-[#e0e3f2] bg-white px-5 py-6 dark:border-white/[0.07] dark:bg-[#141418] sm:rounded-[24px] sm:px-9 sm:py-10 lg:px-12 lg:py-11"
        >
          {/* Subtle architectural dot matrix softly masked to the top-left corner (desktop/tablet) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 hidden h-44 w-56 opacity-40 dark:opacity-20 sm:block"
            style={{
              backgroundImage: 'radial-gradient(#5a63df 1px, transparent 1px)',
              backgroundSize: '18px 18px',
              maskImage: 'radial-gradient(ellipse at top left, black 10%, transparent 72%)',
              WebkitMaskImage: 'radial-gradient(ellipse at top left, black 10%, transparent 72%)',
            }}
          />

          <div className="relative z-10 grid items-center gap-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
            {/* Left column: display headline + unified 3-step Learner Panel rail */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#5a63df]/20 bg-[#f4f4fd] px-3 py-1 dark:border-[#8f96ff]/25 dark:bg-[#5a63df]/[0.14]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#a9b1ff]"
                  aria-hidden="true"
                />
                <span className={cn(MICRO, 'text-[#5a63df] dark:text-[#a9b1ff]')}>
                  Start free today
                </span>
              </div>

              <h2 className="mt-3.5 text-[1.68rem] font-bold leading-[1.1] tracking-[-0.03em] text-slate-950 dark:text-white sm:mt-4 sm:text-[2.35rem] lg:text-[2.6rem]">
                Your best IELTS score starts
                <br />
                <span className="text-[#5a63df] dark:text-[#a9b1ff]">
                  with today&apos;s practice.
                </span>
              </h2>

              <p className="mt-3.5 max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                Take a free test now and get an estimated band with clear AI feedback on what to fix
                next.
              </p>

              {/* Unified 3-step hairline rail */}
              <div className="mt-5 grid grid-cols-1 divide-y divide-[#efedf6] border-t border-[#e9e8f5] pt-1 dark:divide-white/[0.06] dark:border-white/[0.08] sm:mt-7 sm:grid-cols-3 sm:gap-5 sm:divide-y-0 sm:pt-5">
                {STEPS.map(({ num, label, detail }, index) => (
                  <m.div
                    key={num}
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={viewport}
                    transition={{
                      delay: reduceMotion ? 0 : 0.1 + index * 0.06,
                      duration: 0.35,
                      ease: EASE_OUT,
                    }}
                    className="flex items-center gap-3 py-2.5 sm:flex-col sm:items-start sm:gap-1.5 sm:py-0"
                  >
                    <span
                      className={cn(
                        NUM,
                        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#e0e3f2] bg-[#f7f7fd] text-[10px] font-bold text-[#5a63df] dark:border-[#8f96ff]/25 dark:bg-[#5a63df]/[0.14] dark:text-[#a9b1ff]'
                      )}
                    >
                      {num}
                    </span>
                    <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2 sm:block">
                      <h3 className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-white">
                        {label}
                      </h3>
                      <p className="truncate text-[11.5px] leading-snug text-slate-500 dark:text-slate-400 sm:mt-0.5 sm:whitespace-normal sm:text-xs">
                        {detail}
                      </p>
                    </div>
                  </m.div>
                ))}
              </div>
            </div>

            {/* Right column: crisp, unmistakable clickable indigo action card */}
            <div className="flex justify-center lg:justify-end">
              <m.button
                type="button"
                onClick={handlePrimaryCta}
                whileHover={reduceMotion ? undefined : { y: -3 }}
                whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="group relative block w-full max-w-full overflow-hidden rounded-[20px] border border-[#3e47b8] bg-white text-left transition-colors duration-200 hover:border-[#343ca6] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5a63df]/30 dark:border-[#6e76ea]/35 dark:bg-[#10111a] sm:max-w-[400px] cursor-pointer"
              >
                {/* Upper solid indigo action panel */}
                <span
                  className="relative block overflow-hidden bg-[#464fc0] px-5 py-5 text-white dark:bg-[#434cb8] sm:px-6 sm:py-6"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                >
                  {/* Subtle hover sheen sweep */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-18deg] bg-linear-to-r from-transparent via-white/18 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[140%] motion-reduce:hidden"
                  />

                  <span className="relative z-10 flex items-center justify-between gap-4">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2 sm:justify-start">
                        <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Free access
                        </span>
                        <span className={cn(NUM, 'text-[11px] font-medium text-white/75')}>
                          ~2 min setup
                        </span>
                      </span>

                      <b className="mt-3.5 block text-xl font-bold leading-tight tracking-[-0.025em] text-white">
                        Start Your Free Test
                      </b>
                      <span className="mt-1.5 block text-[13px] leading-relaxed text-white/85">
                        Criterion-based Writing &amp; Speaking feedback plus Cambridge mocks.
                      </span>
                    </span>

                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#464fc0] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-1 group-hover:scale-105 sm:h-11 sm:w-11">
                      <ArrowRight
                        className="h-5 w-5 stroke-[2.2] text-[#464fc0]"
                        style={{ color: '#464fc0' }}
                        aria-hidden="true"
                      />
                    </span>
                  </span>

                  {/* Single clean horizontal row of trust checks (never wraps awkwardly) */}
                  <span className="relative z-10 mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/15 pt-3.5 text-[11px] font-semibold text-white/95">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Check
                        className="h-3.5 w-3.5 stroke-[2.5] text-emerald-300"
                        aria-hidden="true"
                      />
                      Band 0–9 estimate
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Check
                        className="h-3.5 w-3.5 stroke-[2.5] text-emerald-300"
                        aria-hidden="true"
                      />
                      No card needed
                    </span>
                  </span>
                </span>

                {/* Lower 4-skill honest footer strip */}
                <span className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e9e8f5] bg-[#fbfbfe] px-4 py-3 dark:border-white/[0.07] dark:bg-[#111115] sm:px-5 sm:py-3.5">
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    {SKILLS.map(({ code, Icon }) => (
                      <span
                        key={code}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e0e3f2] bg-white text-[#5a63df] transition-colors duration-150 group-hover:border-[#5a63df]/35 dark:border-white/10 dark:bg-white/[0.05] dark:text-[#a9b1ff]"
                      >
                        <Icon className="h-3.5 w-3.5 stroke-[2]" />
                      </span>
                    ))}
                  </span>
                  <span className="text-right text-[11px] font-semibold leading-tight text-slate-600 dark:text-slate-300">
                    All 4 IELTS skills
                    <span className="block text-[9.5px] font-medium text-slate-400 dark:text-slate-500 sm:text-[10px]">
                      Reading · Listening · Writing · Speaking
                    </span>
                  </span>
                </span>
              </m.button>
            </div>
          </div>
        </m.div>
      </div>
    </SoftSection>
  );
}
