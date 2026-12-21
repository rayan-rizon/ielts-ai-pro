import React, { Suspense, lazy, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Calculator from 'lucide-react/icons/calculator';
import Repeat from 'lucide-react/icons/repeat';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Zap from 'lucide-react/icons/zap';
import ArrowRight from 'lucide-react/icons/arrow-right';
import ArrowUpRight from 'lucide-react/icons/arrow-up-right';
import Plus from 'lucide-react/icons/plus';
import Minus from 'lucide-react/icons/minus';
import Check from 'lucide-react/icons/check';
import BookOpen from 'lucide-react/icons/book-open';
import Headphones from 'lucide-react/icons/headphones';
import PenLine from 'lucide-react/icons/pen-line';
import Mic from 'lucide-react/icons/mic';
import PublicNavbar from '@/features/core/components/landing/PublicNavbar';
import DocumentHead from '@/components/shared/DocumentHead';
import CookieConsent from '@/components/shared/CookieConsent';
import { useAuth } from '@/features/auth/context/AuthContext.jsx';
import { createPageUrl } from '@/utils';
import { cn } from '@/lib/cn';
import OverallBandCalculator from '@/features/core/components/calculator/OverallBandCalculator';
import RawScoreConverter from '@/features/core/components/calculator/RawScoreConverter';
import { NUM, MICRO } from '@/features/dashboard/components/primitives.jsx';

const Footer = lazy(() => import('@/features/core/components/landing/Footer'));

const faqs = [
  {
    q: 'How is the overall IELTS band score calculated?',
    a: 'It is the average of Listening, Reading, Writing, and Speaking, rounded to the nearest half band — 6.25 rounds up to 6.5, and 6.75 rounds up to 7.0.',
  },
  {
    q: 'How many correct answers yield Band 7.0 in Listening & Reading?',
    a: 'Around 30 of 40 for Listening and Academic Reading. General Training Reading needs about 34.',
  },
  {
    q: 'Is this IELTS band score calculator official?',
    a: 'No. It applies official Cambridge rounding for practice estimates. Only authorized test centres issue real result certificates.',
  },
  {
    q: 'How are Writing and Speaking band scores decided?',
    a: 'Examiners score Task Achievement, Coherence & Cohesion, Lexical Resource, and Grammar. IELTS Ai Pro grades the same four criteria in real time.',
  },
];

const CTA_STEPS = [
  { num: '01', label: 'Target calibration', detail: 'Know the exact band you need.' },
  { num: '02', label: '4-criterion rubrics', detail: 'Instant diagnostic feedback.' },
  { num: '03', label: 'Bridge weak skills', detail: 'Raise your lowest score first.' },
];

const SKILLS = [
  { code: 'R', Icon: BookOpen },
  { code: 'L', Icon: Headphones },
  { code: 'W', Icon: PenLine },
  { code: 'S', Icon: Mic },
];

function SectionHeading({ icon: Icon, index, eyebrow, title, description }) {
  return (
    <div className="mb-6 border-b border-[#e4e2f0] pb-4 dark:border-white/[0.07]">
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e0e3f2] bg-[#f4f4fd] text-[#5a63df] dark:border-[#a3a9ff]/25 dark:bg-[#5a63df]/[0.14] dark:text-[#a3a9ff]">
          <Icon className="h-3.5 w-3.5 stroke-2" aria-hidden="true" />
        </span>
        <span className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}>
          {index} · {eyebrow}
        </span>
      </div>
      <div className="mt-2.5 flex flex-col gap-1.5 md:flex-row md:items-baseline md:justify-between md:gap-8">
        <h2 className="text-xl font-bold tracking-[-0.025em] text-slate-950 dark:text-[#f4f4f5] sm:text-2xl lg:text-[1.75rem]">
          {title}
        </h2>
        <p className="max-w-[460px] text-[13px] font-medium leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
          {description}
        </p>
      </div>
    </div>
  );
}

function BandScoreCalculatorHead({ faqs }) {
  return (
    <DocumentHead
      title="IELTS Band Score Calculator | IELTS Ai Pro"
      description="Free IELTS band score calculator: turn your Listening, Reading, Writing and Speaking scores into an overall band, plus raw score conversion."
      canonicalUrl="https://www.ieltsai.pro/ielts-band-score-calculator"
      keywords="IELTS band score calculator, IELTS score calculator, IELTS band calculator, IELTS test band calculator, IELTS score and band calculator, calculate IELTS score, IELTS reading score conversion, IELTS raw score conversion"
      structuredData={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: 'IELTS Band Score Calculator',
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web',
            url: 'https://www.ieltsai.pro/ielts-band-score-calculator',
            description:
              'Calculate your overall IELTS band score from four skill scores using official rounding rules, and convert Listening and Reading raw scores to bands.',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
          {
            '@type': 'FAQPage',
            mainEntity: faqs.map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: 'https://www.ieltsai.pro/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'IELTS Band Score Calculator',
                item: 'https://www.ieltsai.pro/ielts-band-score-calculator',
              },
            ],
          },
        ],
      }}
    />
  );
}

function BandScoreCalculatorHero() {
  const trustPoints = [
    { icon: ShieldCheck, label: 'Official Cambridge rounding' },
    { icon: Zap, label: 'Live results · no sign-up' },
  ];

  return (
    <section
      className="relative overflow-hidden border-b border-[#e2e5f1] bg-[#f5f6fc] pb-10 pt-24 dark:border-white/[0.07] dark:bg-[#0b0b0e] sm:pb-12 sm:pt-28"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(74,83,209,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(74,83,209,0.045) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#5a63df]/20 bg-white px-3 py-1 dark:border-white/[0.10] dark:bg-[#141418]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#a3a9ff]"
                aria-hidden="true"
              />
              <span className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>
                Free IELTS tool
              </span>
            </span>

            <h1 className="mt-4 text-[clamp(2.1rem,3.6vw,3.25rem)] font-bold leading-[1.06] tracking-[-0.035em] text-slate-950 dark:text-[#f4f4f5]">
              IELTS Band Score{' '}
              <span className="text-[#5a63df] dark:text-[#a3a9ff]">Calculator</span>
            </h1>

            <p className="mt-3.5 max-w-xl text-[15px] leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
              Turn four skill scores into an overall band with official rounding, then convert
              Listening and Reading raw scores out of 40.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 lg:hidden">
              {trustPoints.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e0e3f2] bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-white/[0.08] dark:bg-[#141418] dark:text-[#d4d4d8]"
                >
                  <Icon
                    className="h-3.5 w-3.5 text-[#5a63df] dark:text-[#a3a9ff]"
                    aria-hidden="true"
                  />
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="hidden lg:flex flex-col gap-2 rounded-2xl border border-[#e0e3f2] bg-white p-4 dark:border-white/[0.08] dark:bg-[#141418]">
            <span className={cn(MICRO, 'px-1 text-slate-500 dark:text-[#a1a1aa]')}>
              Calculation standards
            </span>
            {trustPoints.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2.5 rounded-xl border border-[#efedf6] bg-[#fbfbfe] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:border-white/[0.06] dark:bg-[#1b1b21] dark:text-[#f4f4f5]"
              >
                <Icon
                  className="h-4 w-4 shrink-0 text-[#5a63df] dark:text-[#a3a9ff]"
                  aria-hidden="true"
                />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function BandScoreCalculatorFaq({ faqs, handlePrimaryCta }) {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section
      aria-labelledby="calc-faq-heading"
      className="border-t border-[#e2e5f1] bg-white py-16 dark:border-white/[0.07] dark:bg-[#09090b] md:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-[0.42fr_0.58fr] lg:gap-16">
          <div className="lg:sticky lg:top-24">
            <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#a3a9ff]')}>03 · FAQ</p>
            <h2
              id="calc-faq-heading"
              className="mt-3 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-[#f4f4f5] sm:text-[2.15rem]"
            >
              Common questions,
              <br className="hidden sm:block" /> answered plainly.
            </h2>
            <p className="mt-3.5 max-w-sm text-[15px] leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
              How official band calculations, rounding thresholds, and raw scores work.
            </p>
            <div className="mt-7 border-t border-[#e4e2f0] pt-5 dark:border-white/[0.08]">
              <p className="text-sm text-slate-600 dark:text-[#a1a1aa]">
                Ready for real criterion feedback?
              </p>
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#5a63df] transition-colors duration-150 hover:text-[#464fc0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:text-[#a3a9ff] dark:hover:text-white cursor-pointer"
              >
                <span>Start Practice Assessment</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="border-t border-[#e4e2f0] dark:border-white/[0.08]">
            {faqs.map((faq, index) => {
              const isOpen = openIndex === index;
              const panelId = `calc-faq-panel-${index}`;
              const triggerId = `calc-faq-trigger-${index}`;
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
                            ? 'text-[#5a63df] dark:text-[#a3a9ff]'
                            : 'text-slate-900 hover:text-slate-950 dark:text-[#f4f4f5] dark:hover:text-white'
                        )}
                      >
                        {faq.q}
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
                        {faq.a}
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

function BandScoreCalculatorCta({ handlePrimaryCta }) {
  return (
    <section className="border-t border-[#e2e5f1] bg-[#f2f4fa] py-12 dark:border-white/[0.07] dark:bg-[#0f0f12] md:py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[24px] border border-[#e0e3f2] bg-white px-6 py-8 dark:border-white/[0.07] dark:bg-[#141418] sm:px-9 sm:py-10 lg:px-12 lg:py-11">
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
                  Stop estimating
                </span>
              </div>

              <h2 className="mt-4 text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-[#f4f4f5] sm:text-[2.25rem]">
                Know your score.{' '}
                <span className="text-[#5a63df] dark:text-[#a3a9ff]">
                  Prepare with real feedback.
                </span>
              </h2>

              <p className="mt-3.5 max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
                IELTS Ai Pro grades Writing and Speaking on all four IELTS criteria to pinpoint the
                exact skill holding your band back.
              </p>

              <div className="mt-7 grid grid-cols-1 gap-4 border-t border-[#e9e8f5] pt-5 dark:border-white/[0.08] sm:grid-cols-3 sm:gap-5">
                {CTA_STEPS.map(({ num, label, detail }) => (
                  <div key={num} className="flex items-start gap-2.5 sm:flex-col sm:gap-1.5">
                    <span
                      className={cn(
                        NUM,
                        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#e0e3f2] bg-[#f7f7fd] text-[10px] font-bold text-[#5a63df] dark:border-[#a3a9ff]/25 dark:bg-[#5a63df]/[0.14] dark:text-[#a3a9ff]'
                      )}
                    >
                      {num}
                    </span>
                    <div>
                      <h3 className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-[#f4f4f5]">
                        {label}
                      </h3>
                      <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-[#a1a1aa]">
                        {detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-center lg:justify-end">
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="group relative block w-full max-w-full overflow-hidden rounded-[20px] border border-[#3e47b8] bg-white text-left transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5a63df]/30 dark:border-[#a3a9ff]/25 dark:bg-[#111115] sm:max-w-[400px] cursor-pointer"
              >
                <span
                  className="relative block overflow-hidden bg-[#464fc0] px-6 py-6 text-white dark:bg-[#434cb8]"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                >
                  <span className="relative z-10 flex items-center justify-between gap-4">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Free access
                        </span>
                        <span className={cn(NUM, 'text-[11px] font-medium text-white/75')}>
                          ~2 min setup
                        </span>
                      </span>
                      <b className="mt-3.5 block text-xl font-bold leading-tight tracking-[-0.025em] text-white">
                        Test Your True Band
                      </b>
                      <span className="mt-1.5 block text-[13px] leading-relaxed text-white/85">
                        Criterion-based Writing &amp; Speaking feedback plus Cambridge mocks.
                      </span>
                    </span>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white transition-transform duration-200 group-hover:translate-x-1">
                      <ArrowRight
                        className="h-5 w-5 stroke-[2.2]"
                        style={{ color: '#464fc0' }}
                        aria-hidden="true"
                      />
                    </span>
                  </span>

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

                <span className="flex items-center justify-between gap-3 border-t border-[#e9e8f5] bg-[#fbfbfe] px-5 py-3.5 dark:border-white/[0.07] dark:bg-[#111115]">
                  <span className="flex items-center gap-1.5" aria-hidden="true">
                    {SKILLS.map(({ code, Icon }) => (
                      <span
                        key={code}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e0e3f2] bg-white text-[#5a63df] dark:border-white/10 dark:bg-white/[0.05] dark:text-[#a3a9ff]"
                      >
                        <Icon className="h-3.5 w-3.5 stroke-[2]" />
                      </span>
                    ))}
                  </span>
                  <span className="text-right text-[11px] font-semibold leading-tight text-slate-600 dark:text-[#d4d4d8]">
                    All 4 IELTS skills
                    <span className="block text-[10px] font-medium text-slate-400 dark:text-[#a1a1aa]">
                      Reading · Listening · Writing · Speaking
                    </span>
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BandScoreCalculatorTools({ handlePrimaryCta }) {
  return (
    <main className="relative z-10">
      <BandScoreCalculatorHero />

      {/* Tool 1: overall band */}
      <section
        id="overall-band-calculator"
        className="mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8 lg:py-14"
      >
        <SectionHeading
          icon={Calculator}
          index="01"
          eyebrow="Overall band"
          title="Estimate your overall band score"
          description="Set your four skill scores. The overall band updates live using official IELTS averaging and rounding."
        />
        <OverallBandCalculator handlePrimaryCta={handlePrimaryCta} />
      </section>

      {/* Tool 2: raw score converter */}
      <section
        id="raw-score-converter"
        className="border-t border-[#e2e5f1] bg-[#f2f4fa] py-12 dark:border-white/[0.07] dark:bg-[#0f0f12] lg:py-14"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeading
            icon={Repeat}
            index="02"
            eyebrow="Raw score converter"
            title="Convert correct answers to a band"
            description="40 questions each, no penalty for wrong answers. Pick a section and set how many you got right."
          />
          <RawScoreConverter />
        </div>
      </section>

      <BandScoreCalculatorFaq faqs={faqs} handlePrimaryCta={handlePrimaryCta} />

      <BandScoreCalculatorCta handlePrimaryCta={handlePrimaryCta} />
    </main>
  );
}

export default function BandScoreCalculator() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const handlePrimaryCta = () =>
    navigate(user && !authLoading ? createPageUrl('Dashboard') : createPageUrl('SignUp'));

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-foreground transition-colors duration-200 dark:bg-[#09090b]">
      <BandScoreCalculatorHead faqs={faqs} />

      <PublicNavbar />

      <BandScoreCalculatorTools handlePrimaryCta={handlePrimaryCta} />

      <Suspense fallback={null}>
        <Footer />
      </Suspense>
      <CookieConsent />
    </div>
  );
}
