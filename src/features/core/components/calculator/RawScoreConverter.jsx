import React, { useState } from 'react';
import Minus from 'lucide-react/icons/minus';
import Plus from 'lucide-react/icons/plus';
import Info from 'lucide-react/icons/info';
import { cn } from '@/lib/cn';
import { RAW_SCORE_TABLES, rawScoreToBand, tableRows } from './calculatorData';
import { panelClass } from './calculatorStyles';
import { NUM, MICRO } from '@/features/dashboard/components/primitives.jsx';

const TEST_KEYS = ['listening', 'readingAcademic', 'readingGeneral'];

function StepButton({ label, icon: Icon, onClick, disabled }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e0e3f2] bg-white text-slate-600 transition-colors duration-150 hover:border-[#5a63df]/45 hover:text-[#5a63df] disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/[0.10] dark:bg-[#1b1b21] dark:text-[#d4d4d8] dark:hover:border-[#a3a9ff]/40 cursor-pointer"
    >
      <Icon className="h-3.5 w-3.5 stroke-[2.25]" />
    </button>
  );
}

export default function RawScoreConverter() {
  const [testKey, setTestKey] = useState('listening');
  const [raw, setRaw] = useState(30);

  const band = rawScoreToBand(testKey, raw);
  const rows = tableRows(testKey);
  const active = RAW_SCORE_TABLES[testKey];
  const clamp = (n) => Math.max(0, Math.min(40, n));

  return (
    <div className="grid items-start gap-5 lg:grid-cols-12">
      {/* Interactive Conversion Tool */}
      <section className={cn(panelClass, 'lg:col-span-7')}>
        <header
          className="border-b border-[#e4e2f0] p-2.5 dark:border-white/[0.07] sm:p-3"
          role="group"
          aria-label="Select test section for conversion"
        >
          <div className="grid grid-cols-1 gap-1 rounded-xl border border-[#e0e3f2] bg-[#f5f6fc] p-1 dark:border-white/[0.07] dark:bg-[#111115] sm:grid-cols-3">
            {TEST_KEYS.map((key) => {
              const isSelected = testKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setTestKey(key)}
                  className={cn(
                    'min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                    isSelected
                      ? 'bg-[#5a63df] text-white'
                      : 'text-slate-600 hover:bg-white hover:text-slate-950 dark:text-[#a1a1aa] dark:hover:bg-white/[0.05] dark:hover:text-white'
                  )}
                >
                  {RAW_SCORE_TABLES[key].label}
                </button>
              );
            })}
          </div>
        </header>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="raw-score-slider"
              className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}
            >
              Correct answers (out of 40)
            </label>
            <div className="flex items-center gap-2">
              <StepButton
                label="One fewer correct answer"
                icon={Minus}
                onClick={() => setRaw((n) => clamp(n - 1))}
                disabled={raw <= 0}
              />
              <span
                className={cn(
                  NUM,
                  'w-16 text-center text-2xl font-bold text-slate-950 dark:text-[#f4f4f5]'
                )}
              >
                {raw}
                <span className="text-xs font-medium text-slate-400 dark:text-[#71717a]">/40</span>
              </span>
              <StepButton
                label="One more correct answer"
                icon={Plus}
                onClick={() => setRaw((n) => clamp(n + 1))}
                disabled={raw >= 40}
              />
            </div>
          </div>

          <input
            id="raw-score-slider"
            type="range"
            min="0"
            max="40"
            step="1"
            value={raw}
            onChange={(e) => setRaw(parseInt(e.target.value, 10))}
            className="calc-range mt-5 h-1.5 w-full cursor-pointer appearance-none rounded-full"
            style={{
              background: `linear-gradient(to right, #5a63df 0%, #5a63df ${(raw / 40) * 100}%, var(--calc-track, #e6e8f5) ${(raw / 40) * 100}%)`,
            }}
          />
          <div
            className={cn(
              NUM,
              'mt-2 flex justify-between text-[10px] font-medium text-slate-400 dark:text-[#71717a]'
            )}
          >
            <span>0</span>
            <span>10</span>
            <span>20</span>
            <span>30</span>
            <span>40</span>
          </div>

          {/* Crisp high-contrast readout strip */}
          <div
            className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-[#e0e3f2] bg-[#fbfbfe] px-5 py-4 dark:border-white/[0.08] dark:bg-[#111115]"
            aria-live="polite"
          >
            <div>
              <span className={cn(MICRO, 'text-slate-500 dark:text-[#a1a1aa]')}>
                Estimated Band · {active.label}
              </span>
              <p className="mt-1 text-sm font-medium text-slate-700 dark:text-[#d4d4d8]">
                <strong className={cn(NUM, 'font-bold text-slate-950 dark:text-white')}>
                  {raw}
                </strong>{' '}
                of 40 correct ≈ Band{' '}
                <strong className={cn(NUM, 'font-bold text-[#5a63df] dark:text-[#a3a9ff]')}>
                  {band.toFixed(1)}
                </strong>
              </p>
            </div>
            <div className="flex flex-col items-end rounded-xl bg-[#5a63df] px-4 py-2 text-white">
              <strong className={cn(NUM, 'text-2xl font-bold leading-none')}>
                {band.toFixed(1)}
              </strong>
              <span className={cn(NUM, 'mt-0.5 text-[10px] font-medium text-white/75')}>
                {raw}/40
              </span>
            </div>
          </div>
        </div>

        <p className="flex items-start gap-2 border-t border-[#efedf6] bg-[#fbfbfe] px-5 py-3.5 text-[11px] font-medium leading-relaxed text-slate-500 dark:border-white/[0.07] dark:bg-[#111115] dark:text-[#a1a1aa] sm:px-6">
          <Info
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5a63df] dark:text-[#a3a9ff]"
            aria-hidden="true"
          />
          <span>
            {active.note} Typical values — official raw thresholds vary slightly between test
            versions based on difficulty.
          </span>
        </p>
      </section>

      {/* Balanced Reference Scale */}
      <section className={cn(panelClass, 'lg:col-span-5 lg:sticky lg:top-24 lg:self-start')}>
        <header className="flex items-center justify-between gap-3 border-b border-[#e4e2f0] px-5 py-3.5 dark:border-white/[0.07]">
          <h3 className={cn(MICRO, 'text-slate-900 dark:text-[#f4f4f5]')}>{active.label} scale</h3>
          <span className={cn(MICRO, 'text-slate-400 dark:text-[#71717a]')}>Correct → Band</span>
        </header>

        <ul className="divide-y divide-[#efedf6] dark:divide-white/[0.06]">
          {rows.map((row) => {
            const isActive = row.band === band.toFixed(1);
            return (
              <li
                key={row.band}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'flex items-center justify-between px-5 py-2.5 text-xs transition-colors duration-150',
                  isActive
                    ? 'bg-[#f4f4fd] font-bold text-[#464fc0] dark:bg-[#5a63df]/[0.15] dark:text-[#c7ccff]'
                    : 'text-slate-600 hover:bg-[#fbfbfe] dark:text-[#a1a1aa] dark:hover:bg-white/[0.02]'
                )}
              >
                <span className={NUM}>{row.range} correct</span>
                <span
                  className={cn(
                    NUM,
                    'rounded-md px-2 py-0.5 text-[11px] font-bold',
                    isActive
                      ? 'bg-[#5a63df] text-white'
                      : 'bg-[#f4f4fa] text-slate-800 dark:bg-white/[0.06] dark:text-[#d4d4d8]'
                  )}
                >
                  Band {row.band}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
