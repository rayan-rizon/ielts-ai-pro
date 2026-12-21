import React, { useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO } from '@/features/dashboard/components/primitives';
import { FAQS } from './checkerConstants';

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section
      aria-labelledby="checker-faq-heading"
      className="border-t border-[#e2e5f1] bg-white py-16 dark:border-white/[0.07] dark:bg-[#09090b] md:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-[0.42fr_0.58fr] lg:gap-16">
          <div className="lg:sticky lg:top-24">
            <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>FAQ</p>
            <h2
              id="checker-faq-heading"
              className="mt-3 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-[#f4f4f5] sm:text-[2.15rem]"
            >
              Before you check
              <br className="hidden sm:block" /> your IELTS writing.
            </h2>
            <p className="mt-3.5 max-w-sm text-[15px] leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
              Clear answers about the Academic-only format, free reports, task context, and
              estimated band scores.
            </p>
            <div className="mt-7 border-t border-[#e4e2f0] pt-5 dark:border-white/[0.08]">
              <a
                href="#checker"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#5a63df] transition-colors duration-150 hover:text-[#464fc0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:text-[#a3a9ff] dark:hover:text-white"
              >
                <span>Analyze my writing free</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="border-t border-[#e4e2f0] dark:border-white/[0.08]">
            {FAQS.map((item, index) => {
              const isOpen = openIndex === index;
              const panelId = `checker-faq-panel-${index}`;
              const triggerId = `checker-faq-trigger-${index}`;
              return (
                <div
                  key={item.question}
                  className="border-b border-[#e4e2f0] dark:border-white/[0.08]"
                >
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
                            ? 'text-[#5a63df] dark:text-[#a3a9ff]'
                            : 'text-slate-900 hover:text-slate-950 dark:text-[#f4f4f5] dark:hover:text-white'
                        )}
                      >
                        {item.question}
                      </span>
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors duration-150',
                          isOpen
                            ? 'border-[#5a63df] bg-[#5a63df] text-white'
                            : 'border-[#e4e2f0] text-slate-500 dark:border-white/15 dark:text-[#a1a1aa]'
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
                      <p className="max-w-[64ch] pb-6 pr-10 text-[15px] leading-[1.68] text-slate-600 dark:text-[#a1a1aa]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
