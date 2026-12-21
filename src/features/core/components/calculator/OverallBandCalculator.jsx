import React, { useState } from 'react';
import { m } from 'framer-motion';
import Headphones from 'lucide-react/icons/headphones';
import BookOpen from 'lucide-react/icons/book-open';
import PenLine from 'lucide-react/icons/pen-line';
import Mic from 'lucide-react/icons/mic';
import TrendingUp from 'lucide-react/icons/trending-up';
import ArrowRight from 'lucide-react/icons/arrow-right';
import Minus from 'lucide-react/icons/minus';
import Plus from 'lucide-react/icons/plus';
import { cn } from '@/lib/cn';
import { roundOverallBand, getRecommendation } from './calculatorData';
import { NUM, MICRO } from '@/features/dashboard/components/primitives.jsx';

const TARGET_OPTIONS = [6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0];

function sliderFill(value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  return {
    background: `linear-gradient(to right, #5a63df 0%, #5a63df ${pct}%, var(--calc-track, #e6e8f5) ${pct}%)`,
  };
}

function SkillRow({ name, value, set, icon: Icon, description, isWeak }) {
  const handleStep = (step) => {
    const next = Math.round((value + step) * 2) / 2;
    if (next >= 4.0 && next <= 9.0) set(next);
  };

  return (
    <div className="px-5 py-2.5 transition-colors duration-150 hover:bg-[#fbfbfe] dark:hover:bg-white/[0.015] sm:px-6 sm:py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
              isWeak
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300'
                : 'border-[#e0e3f2] bg-[#f4f4fd] text-[#5a63df] dark:border-white/[0.08] dark:bg-[#1b1b21] dark:text-[#a3a9ff]'
            )}
          >
            <Icon className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[13.5px] font-semibold leading-tight text-slate-950 dark:text-[#f4f4f5]">
              <span>{name}</span>
              {isWeak && (
                <span className="rounded-full bg-amber-500/12 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700 dark:bg-amber-400/15 dark:text-amber-300">
                  Lowest
                </span>
              )}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500 dark:text-[#a1a1aa]">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-0.5)}
            disabled={value <= 4.0}
            aria-label={`Decrease ${name} band`}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e0e3f2] bg-white text-slate-600 transition-colors duration-150 hover:border-[#5a63df]/45 hover:text-[#5a63df] disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/[0.10] dark:bg-[#1b1b21] dark:text-[#d4d4d8] dark:hover:border-[#a3a9ff]/40 cursor-pointer"
          >
            <Minus className="h-3 w-3 stroke-[2.25]" />
          </button>

          <span
            className={cn(
              NUM,
              'inline-flex w-10 justify-center text-base font-bold text-slate-950 dark:text-[#f4f4f5]'
            )}
          >
            {value.toFixed(1)}
          </span>

          <button
            type="button"
            onClick={() => handleStep(0.5)}
            disabled={value >= 9.0}
            aria-label={`Increase ${name} band`}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e0e3f2] bg-white text-slate-600 transition-colors duration-150 hover:border-[#5a63df]/45 hover:text-[#5a63df] disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/[0.10] dark:bg-[#1b1b21] dark:text-[#d4d4d8] dark:hover:border-[#a3a9ff]/40 cursor-pointer"
          >
            <Plus className="h-3 w-3 stroke-[2.25]" />
          </button>
        </div>
      </div>

      <div className="mt-2 px-0.5">
        <input
          type="range"
          min="4.0"
          max="9.0"
          step="0.5"
          value={value}
          aria-label={`${name} band score`}
          onChange={(e) => set(parseFloat(e.target.value))}
          className="calc-range h-1.5 w-full cursor-pointer appearance-none rounded-full"
          style={sliderFill(value, 4, 9)}
        />
      </div>
    </div>
  );
}

export default function OverallBandCalculator({ handlePrimaryCta }) {
  const [listening, setListening] = useState(6.5);
  const [reading, setReading] = useState(6.5);
  const [writing, setWriting] = useState(6.0);
  const [speaking, setSpeaking] = useState(6.0);
  const [target, setTarget] = useState(7.0);

  const skills = [
    {
      name: 'Listening',
      value: listening,
      set: setListening,
      icon: Headphones,
      description: 'Conversations & lectures',
    },
    {
      name: 'Reading',
      value: reading,
      set: setReading,
      icon: BookOpen,
      description: 'Skimming & comprehension',
    },
    {
      name: 'Writing',
      value: writing,
      set: setWriting,
      icon: PenLine,
      description: 'Structure, vocabulary & grammar',
    },
    {
      name: 'Speaking',
      value: speaking,
      set: setSpeaking,
      icon: Mic,
      description: 'Fluency & pronunciation',
    },
  ];

  const average = (listening + reading + writing + speaking) / 4;
  const overallBand = roundOverallBand(average);
  const recommendation = getRecommendation(overallBand);
  const gap = Math.round((target - overallBand) * 2) / 2;
  const onTrack = gap <= 0;
  const weakest = skills.reduce((min, s) => (s.value < min.value ? s : min), skills[0]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#e0e3f2] bg-white dark:border-white/[0.08] dark:bg-[#141418]">
      <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left: unified 4-skill console */}
        <div className="divide-y divide-[#efedf6] dark:divide-white/[0.06] lg:border-r lg:border-[#e0e3f2] dark:lg:border-white/[0.07]">
          <header className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
            <h3 className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}>
              Your four skill scores
            </h3>
            <span className={cn(NUM, 'text-[11px] font-medium text-slate-400 dark:text-[#71717a]')}>
              Band 4.0 – 9.0
            </span>
          </header>

          {skills.map((skill) => (
            <SkillRow
              key={skill.name}
              {...skill}
              isWeak={skill.name === weakest.name && !onTrack}
            />
          ))}

          {/* Inline target band selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fbfbfe] px-5 py-3.5 dark:bg-[#111115] sm:px-6">
            <span className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}>Target band</span>
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Target band"
            >
              {TARGET_OPTIONS.map((option) => {
                const isSelected = target === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setTarget(option)}
                    className={cn(
                      NUM,
                      'inline-flex h-8 min-w-[40px] items-center justify-center rounded-lg border px-2 text-xs font-bold transition-colors duration-150 cursor-pointer',
                      isSelected
                        ? 'border-[#5a63df] bg-[#5a63df] text-white'
                        : 'border-[#e0e3f2] bg-white text-slate-600 hover:border-[#5a63df]/40 hover:text-slate-950 dark:border-white/[0.08] dark:bg-[#141418] dark:text-[#a1a1aa] dark:hover:text-white'
                    )}
                  >
                    {option.toFixed(1)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: compact elevated live overall score panel */}
        <div className="flex flex-col justify-between bg-[#fbfbfe] p-5 dark:bg-[#111115] sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}>
                Estimated overall band
              </h3>
              <span className="rounded-full border border-[#5a63df]/25 bg-[#f4f4fd] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5a63df] dark:border-[#a3a9ff]/25 dark:bg-[#5a63df]/[0.14] dark:text-[#a3a9ff]">
                {recommendation.level}
              </span>
            </div>

            {/* Precision instrument radial gauge */}
            <div className="mt-4 flex items-center gap-4">
              <div className="relative flex h-[96px] w-[96px] shrink-0 items-center justify-center">
                <svg
                  className="absolute inset-0 h-full w-full"
                  viewBox="0 0 120 120"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="calc-band-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#5a63df" />
                      <stop offset="100%" stopColor="#818cf8" />
                    </linearGradient>
                  </defs>
                  {/* Subtle inner dial well */}
                  <circle cx="60" cy="60" r="42" className="fill-white dark:fill-[#141418]" />
                  {/* Ticked outer bezel */}
                  <circle
                    cx="60"
                    cy="60"
                    r="56"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="1.5 6.8"
                    className="text-slate-300/80 dark:text-white/15"
                  />
                  {/* Base track */}
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    transform="rotate(-90 60 60)"
                    className="text-[#e8e9f5] dark:text-white/[0.08]"
                  />
                  {/* Active gradient arc */}
                  <m.circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="url(#calc-band-grad)"
                    strokeWidth="7"
                    strokeDasharray="301.59"
                    transform="rotate(-90 60 60)"
                    animate={{ strokeDashoffset: 301.59 - (301.59 * overallBand) / 9 }}
                    transition={{ type: 'spring', stiffness: 75, damping: 16 }}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="relative flex flex-col items-center justify-center leading-none">
                  <span className="text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-[#71717a]">
                    Band
                  </span>
                  <strong
                    className={cn(
                      NUM,
                      'mt-0.5 text-[28px] font-bold tracking-[-0.03em] text-slate-950 dark:text-[#f4f4f5]'
                    )}
                  >
                    {overallBand.toFixed(1)}
                  </strong>
                  <span
                    className={cn(
                      NUM,
                      'mt-0.5 text-[9px] font-semibold text-slate-400 dark:text-[#71717a]'
                    )}
                  >
                    / 9.0
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium leading-relaxed text-slate-600 dark:text-[#a1a1aa]">
                  {recommendation.desc}
                </p>
              </div>
            </div>

            {/* Live Cambridge rounding ruler */}
            <div className="mt-4 rounded-xl border border-[#e0e3f2] bg-white px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-[#141418]">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-500 dark:text-[#a1a1aa]">
                  Cambridge rounding
                </span>
                <span className={cn(NUM, 'font-bold text-[#5a63df] dark:text-[#a3a9ff]')}>
                  {average.toFixed(2)} → {overallBand.toFixed(1)}
                </span>
              </div>
              <div className="relative mt-2.5 h-1.5 rounded-full bg-[#ecebf5] dark:bg-white/[0.08]">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-[#5a63df]/25 dark:bg-[#a3a9ff]/25 transition-[width] duration-200"
                  style={{ width: `${((target - 4) / 5) * 100}%` }}
                />
                <div
                  className="absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5a63df] dark:bg-[#a3a9ff] transition-[left] duration-200"
                  style={{ left: `${((overallBand - 4) / 5) * 100}%` }}
                />
              </div>
              <div
                className={cn(
                  NUM,
                  'mt-1.5 flex justify-between text-[9.5px] text-slate-400 dark:text-[#71717a]'
                )}
              >
                <span>4.0</span>
                <span>5.5</span>
                <span>7.0</span>
                <span>8.5</span>
                <span>9.0</span>
              </div>
            </div>

            {/* Compact 2×2 readout grid */}
            <dl className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-[#e0e3f2] bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#141418]">
                <dt className={cn(MICRO, 'text-slate-400 dark:text-[#71717a]')}>Raw average</dt>
                <dd className={cn(NUM, 'mt-0.5 text-sm font-bold text-slate-950 dark:text-white')}>
                  {average.toFixed(2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e0e3f2] bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#141418]">
                <dt className={cn(MICRO, 'text-slate-400 dark:text-[#71717a]')}>
                  {onTrack ? 'Target met' : 'To target'}
                </dt>
                <dd
                  className={cn(
                    NUM,
                    'mt-0.5 text-sm font-bold',
                    onTrack
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {onTrack ? `${target.toFixed(1)} ✓` : `+${gap.toFixed(1)}`}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e0e3f2] bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#141418]">
                <dt className={cn(MICRO, 'text-slate-400 dark:text-[#71717a]')}>Lowest skill</dt>
                <dd className="mt-0.5 text-[13px] font-bold text-slate-950 dark:text-white">
                  {weakest.name}
                </dd>
              </div>
              <div className="rounded-lg border border-[#e0e3f2] bg-white px-3 py-2 dark:border-white/[0.07] dark:bg-[#141418]">
                <dt className={cn(MICRO, 'text-slate-400 dark:text-[#71717a]')}>Study load</dt>
                <dd
                  className={cn(NUM, 'mt-0.5 text-[13px] font-bold text-slate-950 dark:text-white')}
                >
                  {recommendation.hours.split(' hours')[0]} hrs
                </dd>
              </div>
            </dl>

            <p
              className="mt-3 flex items-start gap-2 text-xs leading-snug text-slate-600 dark:text-[#a1a1aa]"
              aria-live="polite"
            >
              <TrendingUp
                className={cn(
                  'mt-0.5 h-3.5 w-3.5 shrink-0',
                  onTrack
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                )}
                aria-hidden="true"
              />
              {onTrack ? (
                <span>
                  Meets your{' '}
                  <strong className="text-slate-900 dark:text-white">{target.toFixed(1)}</strong>{' '}
                  goal — confirm with a full timed mock test.
                </span>
              ) : (
                <span>
                  Lifting{' '}
                  <strong className="text-amber-700 dark:text-amber-300">
                    {weakest.name} ({weakest.value.toFixed(1)})
                  </strong>{' '}
                  raises your overall average fastest.
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrimaryCta}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#5a63df] px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-[#4952ce] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2 cursor-pointer"
          >
            <span>Start focused practice</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
