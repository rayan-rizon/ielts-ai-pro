import React, { useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bot, Building2, Check, Minus, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO } from '@/features/dashboard/components/primitives';
import { SoftSection } from './LandingSection';

const COMPARISON_ROWS = [
  {
    id: 'criteria',
    feature: 'Scored on the IELTS Criteria',
    traditional: { label: 'Vague instructor notes', level: 'weak' },
    genericAi: { label: 'No band per criterion', level: 'weak' },
    aiPro: 'Estimated band for each criterion',
  },
  {
    id: 'pronunciation',
    feature: 'Speaking Pronunciation Analysis',
    traditional: { label: 'Limited live feedback', level: 'partial' },
    genericAi: { label: 'Text only (no voice checks)', level: 'none' },
    aiPro: 'Instant pronunciation feedback',
  },
  {
    id: 'speed',
    feature: 'Feedback Delivery Time',
    traditional: { label: '2 to 5 days wait', level: 'weak' },
    genericAi: { label: 'Instant basic text', level: 'partial' },
    aiPro: 'Instant detailed feedback',
  },
  {
    id: 'personalization',
    feature: 'Study Personalization',
    traditional: { label: 'Same class for everyone', level: 'none' },
    genericAi: { label: 'Needs manual prompts', level: 'partial' },
    aiPro: 'Auto study plan for weak areas',
  },
  {
    id: 'pricing',
    feature: 'Monthly Pricing',
    traditional: { label: 'Monthly course fees', level: 'weak' },
    genericAi: { label: 'Free or paid chat plans', level: 'partial' },
    aiPro: 'Free plan, paid plans month to month',
  },
];

const COMPETITORS = [
  {
    id: 'traditional',
    label: 'vs Traditional Centers',
    shortLabel: 'Traditional',
    columnHeader: 'Traditional centers',
    Icon: Building2,
  },
  {
    id: 'genericAi',
    label: 'vs Generic AI (ChatGPT)',
    shortLabel: 'Generic AI',
    columnHeader: 'Generic AI',
    Icon: Bot,
  },
];

const EASE_OUT = [0.23, 1, 0.32, 1];

function CompetitorIcon({ level }) {
  if (level === 'none') {
    return (
      <span
        className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400"
        aria-hidden="true"
      >
        <X className="h-2.5 w-2.5 stroke-[2.75]" />
      </span>
    );
  }
  return (
    <span
      className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-white/[0.08] dark:text-slate-500"
      aria-hidden="true"
    >
      <Minus className="h-2.5 w-2.5 stroke-[2.75]" />
    </span>
  );
}

export default function ComparisonSection({
  sectionId = 'comparison',
  viewport,
  handlePrimaryCta,
}) {
  const [target, setTarget] = useState('traditional');
  const reduceMotion = useReducedMotion();
  const activeComp = COMPETITORS.find((c) => c.id === target) ?? COMPETITORS[0];
  const CompIcon = activeComp.Icon;

  const handleTabKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const idx = COMPETITORS.findIndex((c) => c.id === target);
      const nextIdx =
        e.key === 'ArrowRight'
          ? (idx + 1) % COMPETITORS.length
          : (idx - 1 + COMPETITORS.length) % COMPETITORS.length;
      setTarget(COMPETITORS[nextIdx].id);
    }
  };

  return (
    <SoftSection
      id={sectionId}
      aria-labelledby="comparison-heading"
      className="scroll-mt-24 bg-[#f2f4fa] py-16 dark:bg-[#0f0f12] lg:py-20"
    >
      <div className="mx-auto max-w-[1120px] px-5 md:px-8">
        {/* Heading + animated segmented control */}
        <m.div
          initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewport}
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="flex flex-col items-center text-center"
        >
          <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#a9b1ff]')}>Head-to-head</p>
          <h2
            id="comparison-heading"
            className="mt-3 text-balance text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-white sm:text-4xl"
          >
            See how we stack up{' '}
            <span className="text-[#5a63df] dark:text-[#a9b1ff]">against other options.</span>
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            Compare classroom feedback, generic AI tools, and criterion-based IELTS practice.
          </p>

          <div
            role="tablist"
            aria-label="Choose alternative to compare against"
            onKeyDown={handleTabKeyDown}
            className="mt-6 flex w-full rounded-xl border border-[#e0e3f2] bg-white p-1 dark:border-white/[0.07] dark:bg-[#141418] sm:mt-7 sm:inline-flex sm:w-auto"
          >
            {COMPETITORS.map(({ id, label, shortLabel, Icon }) => {
              const selected = id === target;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-pressed={selected}
                  onClick={() => setTarget(id)}
                  className={cn(
                    'relative inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] sm:flex-initial sm:gap-2 sm:px-4 cursor-pointer',
                    selected
                      ? 'text-white dark:text-white'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                  )}
                >
                  {selected && (
                    <m.span
                      layoutId="comparison-toggle-pill"
                      transition={
                        reduceMotion ? { duration: 0 } : { duration: 0.24, ease: EASE_OUT }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#5a63df] dark:bg-[#5a63df]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 whitespace-nowrap sm:hidden">vs {shortLabel}</span>
                  <span className="relative z-10 hidden whitespace-nowrap sm:inline">{label}</span>
                </button>
              );
            })}
          </div>
        </m.div>

        {/* Elevated head-to-head card */}
        <m.div
          initial={{ opacity: 0, y: reduceMotion ? 0 : 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewport}
          transition={{ duration: 0.45, delay: reduceMotion ? 0 : 0.06, ease: EASE_OUT }}
          className="mt-8 overflow-hidden rounded-2xl border border-[#e0e3f2] bg-white dark:border-white/[0.07] dark:bg-[#141418]"
        >
          {/* Desktop column header */}
          <div className="hidden border-b border-[#e4e2f0] dark:border-white/[0.08] sm:grid sm:grid-cols-[1.05fr_0.95fr_1.15fr]">
            <div className="flex items-center px-6 py-4">
              <span className={cn(MICRO, 'text-slate-500 dark:text-slate-400')}>What matters</span>
            </div>
            <div className="flex items-center gap-2 px-6 py-4">
              <CompIcon
                className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <span className={cn(MICRO, 'text-slate-500 dark:text-slate-400')}>
                {activeComp.columnHeader}
              </span>
            </div>
            <div className="relative flex items-center gap-2 border-l border-[#e0e3f2] bg-[#f6f6fe] px-6 py-4 dark:border-white/[0.08] dark:bg-[#5a63df]/[0.12]">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[3px] bg-[#5a63df] dark:bg-[#8f96ff]"
              />
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#a9b1ff]"
                aria-hidden="true"
              />
              <span className={cn(MICRO, 'text-[#464fc0] dark:text-[#c7ccff]')}>IELTS Ai Pro</span>
            </div>
          </div>

          {/* Animated comparison rows */}
          <div className="divide-y divide-[#efedf6] dark:divide-white/[0.06]">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-1 transition-colors duration-150 hover:bg-[#fafafe] dark:hover:bg-white/[0.015] sm:grid-cols-[1.05fr_0.95fr_1.15fr]"
              >
                <div className="px-4 pt-3.5 pb-1 sm:flex sm:items-center sm:px-6 sm:py-4.5">
                  <p className="text-[13.5px] font-semibold text-slate-900 dark:text-white">
                    {row.feature}
                  </p>
                </div>

                <div className="px-4 py-1.5 sm:flex sm:items-center sm:px-6 sm:py-4.5">
                  <AnimatePresence mode="wait" initial={false}>
                    <m.div
                      key={`${target}-${row.id}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: EASE_OUT }}
                      className="flex items-center gap-2.5 text-[12.5px] text-slate-500 dark:text-slate-400 sm:text-[13px]"
                    >
                      <CompetitorIcon level={row[target].level} />
                      <span>{row[target].label}</span>
                    </m.div>
                  </AnimatePresence>
                </div>

                <div className="bg-[#f8f8fe] px-4 pb-3.5 pt-2 dark:bg-[#5a63df]/[0.07] sm:flex sm:items-center sm:border-l sm:border-[#e0e3f2] sm:px-6 sm:py-4.5 dark:sm:border-white/[0.08]">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#5a63df] text-white sm:h-5 sm:w-5">
                      <Check
                        className="h-2.5 w-2.5 stroke-[2.75] sm:h-3 sm:w-3"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="text-[13px] font-semibold text-slate-950 dark:text-white sm:text-[13.5px]">
                      {row.aiPro}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Integrated footer CTA strip */}
          <div className="flex flex-col items-start justify-between gap-4 border-t border-[#e0e3f2] bg-[#fbfbfe] px-5 py-4 dark:border-white/[0.07] dark:bg-[#111115] sm:flex-row sm:items-center sm:px-6">
            <p className="text-[13px] text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-white">
                Ready to make the switch?
              </span>{' '}
              Try our free practice tools and get estimated band scores instantly.
            </p>
            {handlePrimaryCta && (
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5a63df] px-5 text-xs font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#464fc0] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] sm:w-auto cursor-pointer"
              >
                <span>Start Free Test</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </m.div>
      </div>
    </SoftSection>
  );
}
