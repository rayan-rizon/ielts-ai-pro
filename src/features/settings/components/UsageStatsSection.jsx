import React from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { PenLine, Mic, FileText, Headphones, Crown, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useUserUsageStats } from '../hooks/useUserUsageStats';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from 'react-router-dom';
import {
  Bar,
  FADE_UP,
  FootNum,
  IconChip,
  MICRO,
  MUTED,
  NUM,
  PANEL,
  PanelFootnote,
  PanelTitle,
  Pill,
  Ring,
  STAGGER_CONTAINER,
  Stat,
  StatRail,
  TILE,
  WELL,
} from '@/features/dashboard/components/primitives';

function AiUsageRow({ icon, label, used, limit, bonus, tone, chipTone, pct, locked }) {
  return (
    <div
      className={cn(
        TILE,
        'flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors duration-150 hover:border-[#5a63df]/30 dark:hover:border-white/20'
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <IconChip icon={icon} tone={chipTone} size="md" />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h4 className="text-[12.5px] font-extrabold tracking-tight text-slate-900 dark:text-white">
              {label}
            </h4>
            {bonus > 0 && (
              <Pill tone="accent" className={NUM}>
                +{bonus}
              </Pill>
            )}
            {locked && (
              <Link to="/pricing" className="transition-transform duration-150 active:scale-[0.97]">
                <Pill tone="accent">Unlock</Pill>
              </Link>
            )}
          </div>
          <p className={cn(NUM, MUTED, 'mt-0.5 text-[11px] font-semibold')}>
            {used} <span className="opacity-60">/</span> {limit === 0 ? '0' : limit}
            <span className="ml-1 font-sans text-[10px] font-medium opacity-75">used</span>
          </p>
        </div>
      </div>
      <Ring value={pct} size={44} stroke={4.5} label={`${Math.round(pct)}%`} tone={tone} />
    </div>
  );
}

const TEST_SEGMENTS = [
  { key: 'reading', label: 'Reading', icon: FileText, tone: 'accent', barClass: 'bg-[#5a63df]' },
  { key: 'listening', label: 'Listening', icon: Headphones, tone: 'rose', barClass: 'bg-rose-500' },
  { key: 'writing', label: 'Writing', icon: PenLine, tone: 'sky', barClass: 'bg-sky-500' },
  { key: 'speaking', label: 'Speaking', icon: Mic, tone: 'emerald', barClass: 'bg-emerald-500' },
];

export default function UsageStatsSection() {
  const { data: stats, isLoading, error } = useUserUsageStats();

  const writingPercent =
    stats?.ai?.writing?.limit === 0
      ? 0
      : (stats?.ai?.writing?.used / stats?.ai?.writing?.limit) * 100 || 0;
  const speakingPercent =
    stats?.ai?.speaking?.limit === 0
      ? 0
      : (stats?.ai?.speaking?.used / stats?.ai?.speaking?.limit) * 100 || 0;

  const totalTests = stats
    ? (stats.tests?.reading || 0) +
      (stats.tests?.listening || 0) +
      (stats.tests?.writing || 0) +
      (stats.tests?.speaking || 0)
    : 0;

  const vocabTotal = stats?.vocabulary?.total || 0;
  const vocabMastered = stats?.vocabulary?.mastered || 0;
  const vocabLimit = stats?.vocabulary?.limit;
  const masteryPct = vocabTotal > 0 ? Math.round((vocabMastered / vocabTotal) * 100) : 0;

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        {isLoading ? (
          <m.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid w-full grid-cols-1 gap-3 lg:grid-cols-12"
          >
            <div className={cn(PANEL, 'p-4 sm:p-5 lg:col-span-6')}>
              <Skeleton className="mb-3 h-4 w-24 rounded" />
              <div className="space-y-2">
                <Skeleton className="h-[62px] rounded-lg" />
                <Skeleton className="h-[62px] rounded-lg" />
              </div>
            </div>
            <div className={cn(PANEL, 'p-4 sm:p-5 lg:col-span-6')}>
              <Skeleton className="mb-3 h-4 w-24 rounded" />
              <div className="space-y-3.5 pt-1">
                <Skeleton className="h-8 rounded-lg" />
                <Skeleton className="h-8 rounded-lg" />
              </div>
            </div>
            <div className={cn(PANEL, 'p-3.5 sm:px-5 lg:col-span-12')}>
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
            <div className={cn(PANEL, 'p-4 sm:p-5 lg:col-span-12')}>
              <Skeleton className="mb-3 h-4 w-32 rounded" />
              <Skeleton className="mb-3 h-2 w-full rounded-full" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
              </div>
            </div>
          </m.div>
        ) : error ? (
          <m.div
            key="error"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn(
              PANEL,
              'border-[rgba(var(--signal-fault),0.25)] bg-[rgba(var(--signal-fault),0.04)] p-6 text-center'
            )}
          >
            <p className="text-sm font-bold text-[rgb(var(--signal-fault))]">
              Failed to load usage statistics
            </p>
          </m.div>
        ) : (
          <m.div
            key="content"
            variants={STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="grid w-full grid-cols-1 gap-3 lg:grid-cols-12"
          >
            {/* AI Usage */}
            <m.section
              variants={FADE_UP}
              className={cn(PANEL, 'flex flex-col p-4 sm:p-5 lg:col-span-6')}
            >
              <PanelTitle
                label="AI usage"
                tip="Monthly limits. Two Task 1 or Task 2 reviews equal one Writing evaluation."
                accent
                action={
                  <Pill tone={stats.tier === 'free' ? 'neutral' : 'accent'}>
                    <Crown className="h-2.5 w-2.5" />
                    {stats.tier}
                  </Pill>
                }
              />

              <div className="flex flex-1 flex-col justify-center gap-2">
                <AiUsageRow
                  icon={PenLine}
                  label="Writing"
                  used={stats.ai.writing.used}
                  limit={stats.ai.writing.limit}
                  bonus={stats.ai.writing.bonus}
                  tone="#5a63df"
                  chipTone="accent"
                  pct={writingPercent}
                />
                <AiUsageRow
                  icon={Mic}
                  label="Speaking"
                  used={stats.ai.speaking.used}
                  limit={stats.ai.speaking.limit}
                  bonus={stats.ai.speaking.bonus}
                  tone="rgb(var(--signal-ok))"
                  chipTone="emerald"
                  pct={speakingPercent}
                  locked={stats.ai.speaking.limit === 0}
                />
              </div>

              <PanelFootnote className="text-[11px] font-medium">
                2 Task 1/2 reviews <span className={NUM}>= 1</span> evaluation
              </PanelFootnote>
            </m.section>

            {/* Vocabulary */}
            <m.section
              variants={FADE_UP}
              className={cn(PANEL, 'flex flex-col p-4 sm:p-5 lg:col-span-6')}
            >
              <PanelTitle
                label="Vocabulary"
                accent
                action={
                  <Pill tone="accent" className={NUM}>
                    <Sparkles className="h-2.5 w-2.5" />
                    {vocabTotal} words
                  </Pill>
                }
              />

              <div className="flex flex-1 flex-col justify-center gap-3.5">
                <div className={cn(TILE, 'space-y-2 p-3')}>
                  <div className="flex items-center justify-between text-xs">
                    <span className={cn(MICRO, MUTED)}>Saved bank</span>
                    <span className={cn(NUM, 'text-xs font-bold text-slate-900 dark:text-white')}>
                      {vocabTotal}{' '}
                      <span className="font-normal text-slate-400">
                        / {vocabLimit === Infinity ? '∞' : vocabLimit}
                      </span>
                    </span>
                  </div>
                  {vocabLimit === Infinity ? (
                    <div className={cn(WELL, 'flex h-1.5 w-full overflow-hidden rounded-full')}>
                      <div className="h-full w-full rounded-full bg-[#5a63df]/25 dark:bg-[#8f97ff]/30" />
                    </div>
                  ) : (
                    <Bar value={(vocabTotal / vocabLimit) * 100} />
                  )}
                </div>

                <div className={cn(TILE, 'space-y-2 p-3')}>
                  <div className="flex items-center justify-between text-xs">
                    <span className={cn(MICRO, MUTED)}>Mastered</span>
                    <div className="flex items-center gap-1.5">
                      <span className={cn(NUM, 'text-xs font-bold text-slate-900 dark:text-white')}>
                        {vocabMastered}{' '}
                        <span className="font-normal text-slate-400">/ {vocabTotal}</span>
                      </span>
                      <Pill tone={masteryPct >= 50 ? 'ok' : 'neutral'} className={NUM}>
                        {masteryPct}%
                      </Pill>
                    </div>
                  </div>
                  <Bar
                    value={vocabTotal > 0 ? (vocabMastered / vocabTotal) * 100 : 0}
                    fill="bg-emerald-500"
                  />
                </div>
              </div>

              <PanelFootnote className="text-[11px] font-medium">
                Mastery rate <FootNum>{masteryPct}%</FootNum> across saved bank
              </PanelFootnote>
            </m.section>

            {/* Reading & Listening starts */}
            <m.section
              variants={FADE_UP}
              className={cn(
                PANEL,
                'flex flex-col gap-3 p-3.5 sm:px-5 sm:py-3.5 lg:col-span-12 lg:flex-row lg:items-center lg:justify-between'
              )}
            >
              <PanelTitle
                label="Reading & Listening starts"
                tip="Practice and Exam starts count when you begin. Resuming a test does not use another one."
                accent
                className="mb-0"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center lg:gap-2.5">
                {[
                  { key: 'reading', label: 'Reading', icon: FileText, tone: 'accent' },
                  { key: 'listening', label: 'Listening', icon: Headphones, tone: 'rose' },
                ].map(({ key, label, icon, tone }) => {
                  const quota = stats.testStarts?.[key];
                  const unlimited = !quota || quota.limit === -1;
                  const used = unlimited ? 0 : Math.min(quota.used ?? 0, quota.limit);
                  return (
                    <div
                      key={key}
                      className={cn(
                        TILE,
                        'flex items-center justify-between gap-3 px-3 py-2 lg:min-w-[200px]'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <IconChip icon={icon} tone={tone} size="sm" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {label}
                        </span>
                      </div>
                      {unlimited ? (
                        <Pill tone="ok">Unlimited</Pill>
                      ) : (
                        <span className={cn(NUM, MUTED, 'text-[11px] font-bold')}>
                          {used}/{quota.limit} used
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </m.section>

            {/* Practice tests */}
            <m.section variants={FADE_UP} className={cn(PANEL, 'p-4 sm:p-5 lg:col-span-12')}>
              <PanelTitle
                label="Practice tests"
                accent
                action={
                  <Pill tone="neutral" className={NUM}>
                    {totalTests} completed
                  </Pill>
                }
              />

              {/* Proportional skill distribution bar */}
              <div
                className={cn(
                  WELL,
                  'mb-3 flex h-2 w-full gap-0.5 overflow-hidden rounded-full p-0.5'
                )}
                aria-hidden="true"
              >
                {totalTests > 0 &&
                  TEST_SEGMENTS.map(({ key, barClass }) => {
                    const count = stats.tests?.[key] || 0;
                    if (count <= 0) return null;
                    const widthPct = (count / totalTests) * 100;
                    return (
                      <div
                        key={key}
                        style={{ width: `${widthPct}%` }}
                        className={cn(
                          barClass,
                          'h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]'
                        )}
                      />
                    );
                  })}
              </div>

              <div className="overflow-hidden rounded-lg border border-[#ebeaf7] bg-[#fbfbfe]/70 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <StatRail>
                  {TEST_SEGMENTS.map(({ key, label, icon, tone }) => {
                    const count = stats.tests?.[key] || 0;
                    const share = totalTests > 0 ? Math.round((count / totalTests) * 100) : 0;
                    return (
                      <Stat
                        key={key}
                        bare
                        size="sm"
                        icon={icon}
                        tone={tone}
                        label={label}
                        value={count}
                        unit={totalTests > 0 ? `${share}%` : undefined}
                      />
                    );
                  })}
                </StatRail>
              </div>
            </m.section>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
