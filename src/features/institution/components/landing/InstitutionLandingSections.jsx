import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Building2,
  Check,
  Clock,
  FileText,
  Headphones,
  HelpCircle,
  Layers,
  Mail,
  Mic,
  Pencil,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  PANEL,
  WELL,
  NUM,
  MICRO,
  TITLE,
  MUTED,
  IconChip,
} from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import {
  institutionLanding as content,
  portalFeatures,
  practiceFeatures,
  approvalSteps,
  institutionFaqs,
} from '../../content/landingContent';
import PortalPreview from './PortalPreview';
import SkillVisual from './SkillVisual';

const skillIcons = [BookOpen, Headphones, Pencil, Mic];
const portalIcons = [UserPlus, ShoppingCart, FileText];
const stepIcons = [FileText, Users, Mail];

const academicBenefits = [
  {
    title: 'One bill for your institution',
    desc: 'Purchases and invoices stay separate from students’ own subscriptions.',
    icon: FileText,
    badge: 'Billing',
  },
  {
    title: 'Invite a whole class',
    desc: 'Upload a list of emails, check it, and send every invitation at once.',
    icon: UserPlus,
    badge: 'Invites',
  },
  {
    title: 'Seats start when students join',
    desc: 'Buy ahead for next term. Access only starts once a student joins.',
    icon: Users,
    badge: 'Seats',
  },
  {
    title: 'Lower rates for more seats',
    desc: 'Prices drop from 10 seats. Ask us about a custom package.',
    icon: Award,
    badge: 'Pricing',
  },
];

export function SectionEyebrow({ icon: Icon = Sparkles, children }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[#ded9ff] bg-[#f2f0ff]/80 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#5a63df] shadow-xs backdrop-blur-md transition-all duration-300 dark:border-[#5a63df]/30 dark:bg-[#5a63df]/15 dark:text-[#a9afff]">
      <Icon
        className="h-3.5 w-3.5 text-[#5a63df] dark:text-[#a9afff] shrink-0"
        aria-hidden="true"
      />
      <span>{children}</span>
    </div>
  );
}

export function InstitutionPortalFeaturesSection() {
  return (
    <section
      id="features"
      className="relative py-16 sm:py-24 border-t border-[#e4e2f0]/70 dark:border-white/[0.07] bg-slate-50/60 dark:bg-white/[0.01]"
      aria-labelledby="portal-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <SectionEyebrow icon={Layers}>Institution Portal</SectionEyebrow>
          <h2
            id="portal-heading"
            className="text-balance text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-950 dark:text-white"
          >
            One portal.{' '}
            <span className="text-[#5a63df] dark:text-[#8f97ff]">Every student connected.</span>
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            Manage invitations, student access, seat purchases and billing in one simple place.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-4">
            {portalFeatures.map((feature, i) => {
              const Icon = portalIcons[i];
              return (
                <div
                  key={feature.title}
                  className={cn(
                    PANEL,
                    'p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#5a63df]/35 dark:hover:border-[#8f97ff]/30'
                  )}
                >
                  <div className="flex items-start gap-4">
                    <IconChip
                      icon={Icon}
                      tone={i === 0 ? 'accent' : i === 1 ? 'emerald' : 'sky'}
                      size="md"
                    />
                    <div className="space-y-1">
                      <h3 className={cn(TITLE, 'text-sm sm:text-base font-extrabold')}>
                        {feature.title}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            <div
              className={cn(
                WELL,
                'p-4 rounded-xl border border-[#e4e2f0]/80 dark:border-white/10 space-y-2'
              )}
            >
              <div className="flex items-center justify-between">
                <span className={cn(MICRO, MUTED)}>Already have a panel?</span>
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                Manage your seats, invitations and students.
              </p>
              <Link
                to={content.secondaryHref}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5a63df] dark:text-[#a9afff] hover:underline pt-1"
              >
                <span>Sign in</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8">
            <PortalPreview />
          </div>
        </div>
      </div>
    </section>
  );
}

export function InstitutionPracticeSkillsSection() {
  const tones = ['sky', 'accent', 'emerald', 'amber'];
  return (
    <section
      className="relative py-16 sm:py-24 border-t border-[#e4e2f0]/70 dark:border-white/[0.07]"
      aria-labelledby="practice-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <SectionEyebrow icon={Sparkles}>Complete IELTS Practice</SectionEyebrow>
          <h2
            id="practice-heading"
            className="text-balance text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-950 dark:text-white"
          >
            Practice that continues{' '}
            <span className="text-[#5a63df] dark:text-[#8f97ff]">beyond the classroom.</span>
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            Give students IELTS online practice in Reading, Listening, Writing and Speaking, with
            realistic tasks and AI feedback on their writing and speaking.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {practiceFeatures.map((feature, i) => {
            const Icon = skillIcons[i];
            return (
              <article
                key={feature.title}
                className={cn(
                  PANEL,
                  'flex flex-col justify-between p-5 space-y-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-md'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <IconChip icon={Icon} tone={tones[i]} size="md" />
                    <span className={cn(MICRO, MUTED)}>Skill 0{i + 1}</span>
                  </div>
                  <h3
                    className={cn(TITLE, 'text-base font-extrabold text-slate-900 dark:text-white')}
                  >
                    {feature.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed min-h-[48px]">
                    {feature.description}
                  </p>
                </div>

                <div
                  className={cn(
                    WELL,
                    'rounded-xl p-3 border border-[#e4e2f0]/60 dark:border-white/[0.05]'
                  )}
                >
                  <SkillVisual index={i} />
                </div>
              </article>
            );
          })}
        </div>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
          Standard Pro or Premium allowances apply. AI feedback and band scores are practice
          estimates.
        </p>
      </div>
    </section>
  );
}

export function InstitutionAcademicBenefitsSection() {
  return (
    <section
      className="relative py-16 sm:py-24 border-t border-[#e4e2f0]/70 dark:border-white/[0.07] bg-slate-50/50 dark:bg-white/[0.01]"
      aria-labelledby="benefits-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <SectionEyebrow icon={ShieldCheck}>Academic Benefits</SectionEyebrow>
          <h2
            id="benefits-heading"
            className="text-balance text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white"
          >
            Built specifically for IELTS providers.
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Less admin for you, the same strong practice for every student.
          </p>
        </div>

        <ul
          className={cn(
            PANEL,
            'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 divide-[#e4e2f0] dark:divide-white/[0.07] overflow-hidden p-0'
          )}
        >
          {academicBenefits.map((item, idx) => (
            <li
              key={item.title}
              className={cn(
                'group p-6 space-y-3 transition-colors duration-200 hover:bg-[#f7f6fd] dark:hover:bg-white/[0.02]',
                idx > 0 && 'lg:border-l border-[#e4e2f0] dark:border-white/[0.07]',
                idx % 2 === 1 && 'sm:border-l',
                idx > 1 && 'sm:border-t lg:border-t-0'
              )}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5a63df]/10 text-[#5a63df] transition-transform duration-200 group-hover:scale-105 dark:bg-[#5a63df]/20 dark:text-[#a9afff]">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="pt-1 text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.desc}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function StepCard({ step, index, outcome }) {
  const Icon = stepIcons[index];
  return (
    <li className="relative flex flex-col items-center text-center lg:px-4">
      <span
        className={cn(
          NUM,
          'relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d9d6fb] bg-white text-lg font-extrabold text-[#5a63df] shadow-xs dark:border-[#5a63df]/40 dark:bg-[#141319] dark:text-[#a9afff]'
        )}
      >
        {index + 1}
      </span>
      <div className={cn(PANEL, 'mt-5 flex w-full flex-1 flex-col items-center gap-3 p-6')}>
        <Icon className="h-5 w-5 text-[#5a63df] dark:text-[#a9afff]" aria-hidden="true" />
        <h3 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          {step.title}
        </h3>
        <p className="max-w-xs text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {step.description}
        </p>
        <span className="mt-auto inline-flex items-center gap-1.5 rounded-full bg-[rgb(var(--signal-ok)/0.1)] px-3 py-1 text-xs font-semibold text-[rgb(var(--signal-ok))]">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {outcome}
        </span>
      </div>
    </li>
  );
}

export function InstitutionHowItWorksSection() {
  const outcomes = ['Your panel is ready', 'Free seats to try', 'Students start practising'];

  return (
    <section
      id="how-it-works"
      className="relative py-16 sm:py-24 border-t border-[#e4e2f0]/70 dark:border-white/[0.07]"
      aria-labelledby="how-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <SectionEyebrow icon={Clock}>Get Started</SectionEyebrow>
          <h2
            id="how-heading"
            className="text-balance text-3xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white"
          >
            How institution access works.
          </h2>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Three steps from request to students practising. No waiting to get into your panel.
          </p>
        </div>

        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute left-[16.6%] right-[16.6%] top-7 hidden h-px bg-linear-to-r from-[#5a63df]/10 via-[#5a63df]/40 to-[#5a63df]/10 lg:block"
          />
          <ol className="relative m-0 grid list-none grid-cols-1 gap-10 p-0 lg:grid-cols-3 lg:gap-0">
            {approvalSteps.map((step, i) => (
              <StepCard key={step.title} step={step} index={i} outcome={outcomes[i]} />
            ))}
          </ol>
        </div>

        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            to={content.primaryHref}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5a63df] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#4a52c9] active:scale-[0.98]"
          >
            <span>{content.primaryCta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Free to request. No payment needed to apply.
          </span>
        </div>
      </div>
    </section>
  );
}

export function InstitutionFaqSection() {
  return (
    <section
      className="relative py-16 sm:py-24 border-t border-[#e4e2f0]/70 dark:border-white/[0.07] bg-slate-50/60 dark:bg-white/[0.01]"
      aria-labelledby="faq-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <SectionEyebrow icon={HelpCircle}>A Few Helpful Answers</SectionEyebrow>
          <h2
            id="faq-heading"
            className="text-balance text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-950 dark:text-white"
          >
            Simple access.{' '}
            <span className="text-[#5a63df] dark:text-[#8f97ff]">Clear expectations.</span>
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            Common questions about seat allowances, student access, billing, and privacy.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <div className={cn(PANEL, 'p-6 space-y-5')}>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5a63df]/10 text-[#5a63df] dark:bg-[#5a63df]/20 dark:text-[#a9afff]">
                  <HelpCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Need something custom?
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Large groups, special durations or custom pricing. Tell us what you need.
                  </p>
                </div>
              </div>
              <Link
                to="/contact"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#5a63df] px-4 py-3 text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-[#4a52c9] active:scale-[0.98]"
              >
                <span>Contact our team</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="flex items-center gap-2 border-t border-[#e4e2f0] pt-4 text-xs text-slate-500 dark:border-white/[0.07] dark:text-slate-400">
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[rgb(var(--signal-ok))]"
                  aria-hidden="true"
                />
                Our team replies to you by email.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8">
            <Accordion type="single" collapsible className="space-y-3">
              {institutionFaqs.map(([question, answer], idx) => (
                <AccordionItem
                  key={idx}
                  value={`item-${idx}`}
                  className={cn(
                    PANEL,
                    'border border-[#e4e2f0] dark:border-white/10 px-5 rounded-xl overflow-hidden'
                  )}
                >
                  <AccordionTrigger className="text-left font-bold text-sm sm:text-base text-slate-900 dark:text-white py-4.5 hover:no-underline hover:text-[#5a63df] dark:hover:text-[#8f97ff]">
                    {question}
                  </AccordionTrigger>
                  <AccordionContent className="text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 pb-4.5">
                    {answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
}

function ClosingCtaChecklist() {
  return (
    <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
      <span className="inline-flex items-center gap-1.5">
        <Check className="h-3.5 w-3.5 text-emerald-500" />
        No upfront payment to apply
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Check className="h-3.5 w-3.5 text-emerald-500" />
        Admin-reviewed applications
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Check className="h-3.5 w-3.5 text-emerald-500" />
        Flexible group licensing
      </span>
    </div>
  );
}

export function InstitutionClosingCtaSection() {
  return (
    <section
      className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
      aria-labelledby="closing-heading"
    >
      <div
        className={cn(
          PANEL,
          'relative overflow-hidden p-8 sm:p-12 lg:p-14 border border-[#ded9ff] dark:border-[#5a63df]/30 bg-linear-to-br from-[#f8f7ff] via-white to-[#f0eeff] dark:from-[#141319] dark:via-[#100f15] dark:to-[#17142b] shadow-md'
        )}
      >
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#5a63df]/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4 text-left">
            <SectionEyebrow icon={Sparkles}>Ready When You Are</SectionEyebrow>
            <h2
              id="closing-heading"
              className="text-balance text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-950 dark:text-white"
            >
              Ready to support your students?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Share your needs. Our academic partnerships team will help you configure the right
              seat tiers for your institution.
            </p>

            <ClosingCtaChecklist />
          </div>

          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 justify-center">
            <Link
              to={content.primaryHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5a63df] px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#4a52c9] hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 text-center"
            >
              <span>{content.primaryCta}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to={content.secondaryHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e4e2f0] bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-[#5a63df]/30 hover:text-[#5a63df] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 dark:border-white/10 dark:bg-[#141319] dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-[#a9afff] text-center"
            >
              <Building2 className="h-4 w-4 text-[#5a63df] dark:text-[#8f97ff]" />
              <span>{content.secondaryCta}</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function InstitutionSkipLink() {
  return (
    <a
      href="#institution-main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-150 focus:rounded-lg focus:bg-[#5a63df] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none"
    >
      Skip to content
    </a>
  );
}

export function InstitutionAmbientAtmosphere() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(168_162_158/0.25)_1px,transparent_0)] bg-size-[24px_24px] opacity-40 dark:bg-[radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.05)_1px,transparent_0)] dark:opacity-25" />
      <div className="absolute -left-28 top-16 h-[460px] w-[460px] rounded-full bg-[#5a63df]/10 blur-[100px] transform-gpu dark:bg-[#5a63df]/15" />
      <div className="absolute -right-28 top-40 h-[520px] w-[520px] rounded-full bg-indigo-500/10 blur-[110px] transform-gpu dark:bg-indigo-500/12" />
    </div>
  );
}
