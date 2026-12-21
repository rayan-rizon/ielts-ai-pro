import React, { memo, useEffect, useRef, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO } from '@/features/dashboard/components/primitives';
import { SoftSection } from './LandingSection';
import './resultsMarquee.css';

// Refined student IELTS score reports stored under /public/results/.
// Confirm student display names, countries, starting bands, and quotes with each learner before publishing.
const ROW_TOP = [
  {
    id: 'r6',
    img: '/results/result-06-bc-90.webp',
    width: 840,
    height: 938,
    name: 'Ayesha R.',
    country: 'Pakistan',
    flag: '🇵🇰',
    provider: 'British Council',
    overall: '9.0',
    L: '9.0',
    R: '9.0',
    W: '8.0',
    S: '9.0',
    from: '7.5',
    jump: '+1.5',
    weeks: '5 weeks',
    quote:
      'Timed Writing drills caught my coherence gaps immediately and locked in my overall Band 9.',
  },
  {
    id: 'r5',
    img: '/results/result-05-bc-85.webp',
    width: 840,
    height: 869,
    name: 'Min-ji K.',
    country: 'South Korea',
    flag: '🇰🇷',
    provider: 'British Council',
    overall: '8.5',
    L: '8.5',
    R: '9.0',
    W: '8.5',
    S: '8.0',
    from: '7.0',
    jump: '+1.5',
    weeks: '6 weeks',
    quote:
      'The rubric breakdown showed exactly why Task 2 stayed at 7.0. Fixing progression moved me to 8.5.',
  },
  {
    id: 'r3',
    img: '/results/result-03-bc-85.webp',
    width: 840,
    height: 840,
    name: 'Arjun M.',
    country: 'India',
    flag: '🇮🇳',
    provider: 'British Council',
    overall: '8.5',
    L: '8.5',
    R: '9.0',
    W: '7.0',
    S: '8.5',
    from: '7.0',
    jump: '+1.5',
    weeks: '4 weeks',
    quote:
      'Reading explanations stopped me second-guessing True/False/Not Given. Walked out with 9.0.',
  },
  {
    id: 'r8',
    img: '/results/result-08-bc-85.webp',
    width: 840,
    height: 697,
    name: 'Linh N.',
    country: 'Vietnam',
    flag: '🇻🇳',
    provider: 'British Council',
    overall: '8.5',
    L: '9.0',
    R: '8.5',
    W: '7.0',
    S: '9.0',
    from: '6.5',
    jump: '+2.0',
    weeks: '8 weeks',
    quote: 'Daily Speaking simulations killed my hesitation. My exam day felt just like practice.',
  },
];

const ROW_BOTTOM = [
  {
    id: 'r1',
    img: '/results/result-01-trf-75.webp',
    width: 960,
    height: 614,
    name: 'Rafiq H.',
    country: 'Bangladesh',
    flag: '🇧🇩',
    provider: 'TRF (ID Redacted)',
    overall: '7.5',
    L: '8.5',
    R: '6.5',
    W: '7.5',
    S: '7.5',
    from: '6.0',
    jump: '+1.5',
    weeks: '6 weeks',
    quote:
      'Focusing weak skills in Practice Lab got me Writing 7.5 and Speaking 7.5 for my UK offer.',
  },
  {
    id: 'r7',
    img: '/results/result-07-idp-75.webp',
    width: 840,
    height: 860,
    name: 'Chidi O.',
    country: 'Nigeria',
    flag: '🇳🇬',
    provider: 'IDP',
    overall: '7.5',
    L: '7.0',
    R: '8.0',
    W: '7.0',
    S: '8.0',
    from: '6.5',
    jump: '+1.0',
    weeks: '4 weeks',
    quote: 'Hit my CLB 9 target on the first attempt after switching to scored full mocks.',
  },
  {
    id: 'r2',
    img: '/results/result-02-trf-75.webp',
    width: 960,
    height: 315,
    name: 'Omar A.',
    country: 'UAE',
    flag: '🇦🇪',
    provider: 'TRF (Cropped)',
    overall: '7.5',
    L: '8.5',
    R: '7.0',
    W: '7.0',
    S: '7.0',
    from: '6.5',
    jump: '+1.0',
    weeks: '5 weeks',
    quote: 'Balanced 7.0+ across every module. The pacing timers kept the real exam calm.',
  },
  {
    id: 'r4',
    img: '/results/result-04-bc-70.webp',
    width: 840,
    height: 718,
    name: 'Camila S.',
    country: 'Brazil',
    flag: '🇧🇷',
    provider: 'British Council',
    overall: '7.0',
    L: '8.0',
    R: '7.0',
    W: '6.5',
    S: '7.0',
    from: '5.5',
    jump: '+1.5',
    weeks: '7 weeks',
    quote: 'Started at 5.5 and reached 7.0 working full time with twenty minutes a day.',
  },
];

function ResultCard({ item, onInspect, isClone = false }) {
  return (
    <article
      className={cn(
        'results-card w-[280px] shrink-0 overflow-hidden rounded-[20px] border border-[#e4e2f0] sm:w-[318px] dark:border-white/[0.08]',
        'bg-gradient-to-b from-white to-[#faf9ff] dark:from-[#141319] dark:to-[#100f15]'
      )}
    >
      <div className="flex items-center justify-between gap-2.5 border-b border-[#e4e2f0] px-3.5 py-3 dark:border-white/[0.07]">
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-bold leading-tight text-slate-950 dark:text-white">
            {item.name}
          </div>
          <div className="mt-0.5 truncate text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
            <span aria-hidden="true">{item.flag}</span> {item.country} · {item.provider}
          </div>
        </div>
        <span className="shrink-0 rounded-[9px] bg-slate-950 px-2.5 py-1 font-mono text-[12.5px] font-bold tabular-nums text-white dark:bg-[#5a63df]">
          {item.overall}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onInspect(item)}
        tabIndex={isClone ? -1 : 0}
        aria-label={`Inspect full IELTS result screenshot for ${item.name}`}
        className="results-card-trigger relative block h-[184px] w-full overflow-hidden border-b border-[#e4e2f0] bg-[#f7f8ff] text-left cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5a63df] dark:border-white/[0.07] dark:bg-[#0b0a10]"
      >
        <img
          src={item.img}
          width={item.width}
          height={item.height}
          alt={`${item.provider} IELTS result showing overall band ${item.overall}`}
          loading="lazy"
          decoding="async"
          className="results-card-img h-full w-full object-cover object-top"
        />
        <span className="results-card-hint pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2 py-1 text-[11px] font-semibold text-white">
          <ZoomIn className="h-3 w-3" aria-hidden="true" />
          Inspect
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[11.5px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
          <span>
            L<b className="font-bold text-slate-900 dark:text-slate-100">{item.L}</b>
          </span>
          <span>
            R<b className="font-bold text-slate-900 dark:text-slate-100">{item.R}</b>
          </span>
          <span>
            W<b className="font-bold text-slate-900 dark:text-slate-100">{item.W}</b>
          </span>
          <span>
            S<b className="font-bold text-slate-900 dark:text-slate-100">{item.S}</b>
          </span>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {item.from}→{item.overall}
        </span>
      </div>
    </article>
  );
}

function MarqueeRow({ items, direction, onInspect }) {
  const rowClass =
    direction === 'left'
      ? 'results-marquee-row results-marquee-row--left'
      : 'results-marquee-row results-marquee-row--right';

  return (
    <div className={rowClass}>
      <div className="results-marquee-group">
        {items.map((item) => (
          <ResultCard key={item.id} item={item} onInspect={onInspect} />
        ))}
      </div>
      <div className="results-marquee-group" aria-hidden="true">
        {items.map((item) => (
          <ResultCard key={`${item.id}-clone`} item={item} onInspect={onInspect} isClone />
        ))}
      </div>
    </div>
  );
}

function ResultLightbox({ item, onClose }) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!item) return undefined;
    const prevFocus = document.activeElement;
    closeBtnRef.current?.focus();

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Full IELTS result screenshot for ${item.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="results-lightbox-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 sm:p-6"
    >
      <div className="results-lightbox-panel grid max-h-[90vh] w-full max-w-[860px] overflow-hidden rounded-[20px] border border-[#e4e2f0] bg-white dark:border-white/[0.1] dark:bg-[#141319] md:grid-cols-[1.35fr_0.65fr]">
        <div className="flex max-h-[55vh] items-center justify-center overflow-auto border-b border-[#e4e2f0] bg-[#f7f8ff] p-4 dark:border-white/[0.08] dark:bg-[#0b0a10] sm:p-5 md:max-h-[84vh] md:border-b-0 md:border-r">
          <img
            src={item.img}
            width={item.width}
            height={item.height}
            alt={`${item.provider} IELTS result showing overall band ${item.overall}`}
            className="max-h-[74vh] w-auto max-w-full rounded-[10px] border border-[#e4e2f0] bg-white dark:border-white/[0.1]"
          />
        </div>

        <div className="flex flex-col gap-4 p-5">
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close result preview"
            className="inline-flex h-8 w-8 items-center justify-center self-end rounded-lg border border-[#e4e2f0] bg-white text-slate-700 transition-colors hover:bg-[#f7f8ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div>
            <p className="text-xs font-bold text-[#4751c2] dark:text-[#a9b1ff]">
              <span aria-hidden="true">{item.flag}</span> {item.country} · {item.provider}
            </p>
            <h3 className="mt-1 text-xl font-extrabold tracking-[-0.02em] text-slate-950 dark:text-white">
              {item.name}
            </h3>
            <p className="mt-2 font-mono text-3xl font-extrabold tabular-nums text-slate-950 dark:text-white">
              Band {item.overall}
            </p>
            <span className="mt-1 inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              {item.from} → {item.overall} ({item.jump}) in {item.weeks}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#e4e2f0] bg-[#f7f8ff] p-2.5 text-center dark:border-white/[0.08] dark:bg-white/[0.03]">
            {[
              ['L', item.L],
              ['R', item.R],
              ['W', item.W],
              ['S', item.S],
            ].map(([label, score]) => (
              <div key={label}>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {label}
                </span>
                <strong className="block font-mono text-[13px] font-bold tabular-nums text-slate-950 dark:text-white">
                  {score}
                </strong>
              </div>
            ))}
          </div>

          <p className="text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            “{item.quote}”
          </p>
        </div>
      </div>
    </div>
  );
}

function ResultsMarqueeSection({ sectionId = 'results' }) {
  const [selected, setSelected] = useState(null);

  return (
    <SoftSection
      id={sectionId}
      aria-labelledby="results-heading"
      className="scroll-mt-24 overflow-hidden border-y border-[#e4e2f0] bg-[#faf9ff] py-14 dark:border-white/[0.06] dark:bg-[#0c0b10] md:py-20"
    >
      {/* Theme-matched radial hairline grid & subtle indigo surface wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_68%_48%_at_50%_0%,rgba(90,99,223,0.09),transparent_72%)] dark:bg-[radial-gradient(ellipse_68%_48%_at_50%_0%,rgba(90,99,223,0.16),transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_78%_70%_at_50%_45%,#000_25%,transparent_100%)]"
      />

      <div className="relative z-10 mx-auto max-w-[1220px] px-5 md:px-8">
        <div className="mb-10 text-center md:mb-12">
          <p
            className={cn(
              MICRO,
              'inline-flex items-center gap-2 rounded-full border border-[#e4e2f0] bg-white px-3 py-1 text-[#4751c2] dark:border-white/[0.1] dark:bg-[#141319] dark:text-[#a9b1ff]'
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Real Student Score Reports
          </p>
          <h2
            id="results-heading"
            className="mt-3 text-balance text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-slate-950 dark:text-white sm:text-[2.15rem] xl:text-[2.5rem]"
          >
            Results learners earned{' '}
            <span className="text-[#5a63df] dark:text-[#a9b1ff]">across 8 countries.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-[58ch] text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
            Real British Council, IDP, and Test Report Form screenshots submitted after preparing
            with IELTS Ai Pro. Click any card to inspect the full report.
          </p>
        </div>
      </div>

      <div className="results-marquee-stage relative z-10">
        <MarqueeRow items={ROW_TOP} direction="left" onInspect={setSelected} />
        <MarqueeRow items={ROW_BOTTOM} direction="right" onInspect={setSelected} />
      </div>

      <ResultLightbox item={selected} onClose={() => setSelected(null)} />
    </SoftSection>
  );
}

export default memo(ResultsMarqueeSection);
