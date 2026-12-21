import React, { memo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import { ArrowUpRight, Check, MessageCircleQuestion, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO } from '@/features/dashboard/components/primitives';
import { SoftSection } from './LandingSection';

const reveal = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.23, 1, 0.32, 1] } },
};

function FAQSection({ sectionId = 'faq', faqs = [], viewport, handlePrimaryCta }) {
  const navigate = useNavigate();
  const [openIndex, setOpenIndex] = useState(0);

  const handleSupport = () => {
    if (handlePrimaryCta) {
      handlePrimaryCta();
      return;
    }
    navigate('/contact');
  };

  return (
    <SoftSection
      id={sectionId}
      aria-labelledby="faq-heading"
      className="scroll-mt-24 bg-white dark:bg-[#09090b] py-12 md:py-20"
    >
      <div className="mx-auto max-w-[1220px] px-5 md:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-[0.42fr_0.58fr] lg:gap-14 xl:gap-16">
          <m.div
            initial="hidden"
            whileInView="show"
            viewport={viewport}
            variants={{ show: { transition: { staggerChildren: 0.08 } } }}
            className="lg:sticky lg:top-24"
          >
            <m.p variants={reveal} className={cn(MICRO, 'text-[#5a63df] dark:text-[#a9b1ff]')}>
              FAQ
            </m.p>
            <m.h2
              id="faq-heading"
              variants={reveal}
              className="mt-3 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-white sm:text-[2.15rem] xl:text-[2.35rem]"
            >
              Common questions,
              <br className="hidden sm:block" /> answered plainly.
            </m.h2>
            <m.p
              variants={reveal}
              className="mt-4 max-w-xs text-[15px] leading-relaxed text-slate-600 dark:text-slate-400"
            >
              How free practice, AI feedback, and band estimates work before you sign up.
            </m.p>

            {/* Quiet FAQ-related Q&A dialogue motif */}
            <m.div
              variants={reveal}
              className="mt-5 hidden max-w-[296px] space-y-2.5 lg:mt-7 lg:block"
              aria-hidden="true"
            >
              <div className="flex items-center gap-2.5 rounded-xl border border-[#e4e2f0] bg-[#fbfbfe] px-3.5 py-2.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#efeffc] text-[#5a63df] dark:bg-[#5a63df]/20 dark:text-[#a9b1ff]">
                  <MessageCircleQuestion className="h-3.5 w-3.5 stroke-[2]" />
                </span>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Is it free to start?
                </span>
              </div>

              <div className="ml-6 flex items-center gap-2.5 rounded-xl border border-[#5a63df]/20 bg-[#f6f6fe] px-3.5 py-2.5 dark:border-[#8f96ff]/25 dark:bg-[#5a63df]/[0.12]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5a63df] text-white">
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </span>
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Yes — all four skills included.
                </span>
              </div>
            </m.div>

            <m.div
              variants={reveal}
              className="mt-7 hidden border-t border-[#e4e2f0] pt-5 dark:border-white/[0.08] lg:block"
            >
              <p className="text-sm text-slate-600 dark:text-[#a1a1aa]">
                Still unsure about a plan or feature?
              </p>
              <button
                type="button"
                onClick={handleSupport}
                className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#5a63df] transition-colors duration-150 hover:text-[#464fc0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2 dark:text-[#a3a9ff] dark:hover:text-white dark:focus-visible:ring-offset-[#09090b] cursor-pointer"
              >
                <span>Talk to support</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </m.div>
          </m.div>

          <m.div
            initial="hidden"
            whileInView="show"
            viewport={viewport}
            variants={reveal}
            className="border-t border-[#e4e2f0] dark:border-white/[0.08]"
          >
            {faqs.map((faq, index) => {
              const isOpen = openIndex === index;
              const panelId = `faq-panel-${index}`;
              const triggerId = `faq-trigger-${index}`;

              return (
                <div key={faq.q} className="border-b border-[#e4e2f0] dark:border-white/[0.08]">
                  <h3 className="m-0">
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-6 py-5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5a63df] cursor-pointer"
                    >
                      <span
                        className={cn(
                          'text-[15px] font-semibold tracking-[-0.015em] transition-colors duration-150 sm:text-base',
                          isOpen
                            ? 'text-[#5a63df] dark:text-[#a9b1ff]'
                            : 'text-slate-900 hover:text-slate-950 dark:text-slate-100 dark:hover:text-white'
                        )}
                      >
                        {faq.q}
                      </span>
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors duration-150',
                          isOpen
                            ? 'border-[#5a63df] bg-[#5a63df] text-white dark:border-[#8f96ff] dark:bg-[#5a63df]'
                            : 'border-[#e4e2f0] text-slate-500 dark:border-white/15 dark:text-slate-400'
                        )}
                        aria-hidden="true"
                      >
                        {isOpen ? (
                          <Minus className="h-3.5 w-3.5 stroke-[2.2]" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
                        )}
                      </span>
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className={cn(
                      'grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-[64ch] pb-6 pr-10 text-[15px] leading-[1.68] text-slate-600 dark:text-slate-300">
                        {faq.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center justify-between gap-4 pt-5 lg:hidden">
              <p className="text-sm text-slate-600 dark:text-[#a1a1aa]">
                Still unsure about a plan?
              </p>
              <button
                type="button"
                onClick={handleSupport}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-[#5a63df] dark:text-[#a3a9ff] cursor-pointer"
              >
                <span>Talk to support</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </m.div>
        </div>
      </div>
    </SoftSection>
  );
}

export default memo(FAQSection);
