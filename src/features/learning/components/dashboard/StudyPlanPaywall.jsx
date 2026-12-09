import React, { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { m, useReducedMotion } from 'framer-motion';
import { Eye } from 'lucide-react';
import {
  AiBadge,
  FADE_UP,
  MUTED,
  STAGGER_CONTAINER,
} from '@/features/dashboard/components/primitives';
import { DEFAULT_PRICING_PLANS } from '@/features/subscription/config/pricingPlans';
import { usePricing } from '@/features/subscription/hooks/usePricing';
import {
  detectIsBangladesh,
  resolvePlanConfig,
} from '@/features/subscription/utils/upgradePricing';
import { cn } from '@/lib/cn';
import { SampleCalendar, SampleLowerRow, SampleRunway } from './paywall/PaywallPreviewGrid';
import { useSamplePlan } from './paywall/samplePlan';
import PaywallOfferRail from './paywall/PaywallOfferRail';

function computeExamContext(user) {
  const targetBand = Number(user?.target_band_score);
  const targetLabel = Number.isFinite(targetBand) && targetBand > 0 ? targetBand.toFixed(1) : '7.5';

  const rawDate = user?.test_date ? String(user.test_date).slice(0, 10) : '';
  if (rawDate) {
    const parsed = new Date(`${rawDate}T12:00:00`);
    const msLeft = parsed.getTime() - Date.now();
    if (Number.isFinite(parsed.getTime()) && msLeft > 0) {
      const daysLeft = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
      const dateLabel = new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(parsed);
      return { targetLabel, daysLeft, dateLabel };
    }
  }
  return { targetLabel, daysLeft: null, dateLabel: null };
}

/**
 * Study plan upgrade screen. The preview is the real Study plan drawn with a
 * sample plan (runway, week calendar, next week, focus skills), beside the offer.
 */
export default function StudyPlanPaywall({ user }) {
  const { search } = useLocation();
  const reduceMotion = useReducedMotion();
  const [selectedTier, setSelectedTier] = useState('pro');
  const { plans, pricingConfig, pricingCountry, isLoading } = usePricing(DEFAULT_PRICING_PLANS);

  const isBD = detectIsBangladesh(pricingCountry, pricingConfig);
  const proData = resolvePlanConfig('pro', plans, pricingConfig, isBD);
  const premiumData = resolvePlanConfig('premium', plans, pricingConfig, isBD);
  const exam = useMemo(() => computeExamContext(user), [user]);
  const sample = useSamplePlan(exam.daysLeft);

  return (
    <m.div
      variants={STAGGER_CONTAINER}
      initial={reduceMotion ? false : 'hidden'}
      animate="visible"
      className="space-y-3"
    >
      <m.header variants={FADE_UP} className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Study plan
        </h1>
        <AiBadge active />
        <span className="inline-flex items-center gap-1 rounded-md border border-[#d5d8fb] bg-[#f4f3fb] px-2 py-0.5 text-[11px] font-bold text-[#4a52c9] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#afb5ff]">
          <Eye className="h-3 w-3" aria-hidden="true" />
          Sample plan
        </span>
        <p className={cn('basis-full text-xs font-medium', MUTED)}>
          This is how your plan to Band {exam.targetLabel} looks. Yours is built from your scores,
          exam date and free time.
        </p>
      </m.header>

      <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="order-2 flex min-w-0 flex-col gap-3 lg:order-1">
          <SampleRunway sample={sample} />
          <SampleCalendar sample={sample} />
          <SampleLowerRow sample={sample} />
        </div>

        <div className="order-1 lg:sticky lg:top-4 lg:order-2">
          <PaywallOfferRail
            search={search}
            examDateLabel={exam.dateLabel}
            selectedTier={selectedTier}
            onSelectTier={setSelectedTier}
            proData={proData}
            premiumData={premiumData}
            isLoading={isLoading}
          />
        </div>
      </div>
    </m.div>
  );
}
