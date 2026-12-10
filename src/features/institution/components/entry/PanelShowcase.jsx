import React from 'react';
import { Link2, RefreshCcw, Wallet } from 'lucide-react';
import { MICRO } from '@/features/dashboard/components/primitives';
import { cn } from '@/lib/cn';

const POINTS = [
  [Wallet, 'Buy Pro or Premium seats for 1 or 3 months'],
  [Link2, 'Invite a whole batch with one join link'],
  [RefreshCcw, 'Get a reminder before access ends, then renew'],
];
const CELLS = [
  { label: 'To hand out', width: '48%', active: false },
  { label: 'Invited', width: '34%', active: false },
  { label: 'Active', width: '76%', active: true },
  { label: 'Ending soon', width: '24%', active: false },
];
const ROWS = [
  [40, 22, true],
  [32, 26, false],
  [46, 18, false],
];

// The panel's outline, drawn without figures or names so nothing reads as real data.
function PanelOutline() {
  return (
    <div
      aria-hidden="true"
      className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_12px_28px_-18px_rgba(15,23,42,0.12)] dark:border-white/12 dark:bg-[#16161d] dark:shadow-none"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/[0.08]">
        <div className="flex gap-4 text-[11px] font-bold text-slate-500 dark:text-slate-400">
          <span className="-mb-px border-b-2 border-[#5a63df] pb-2.5 text-slate-950 dark:text-white">
            Overview
          </span>
          <span className="pb-2.5">Students</span>
          <span className="pb-2.5">Buy seats</span>
          <span className="pb-2.5">Billing</span>
        </div>
        <span className={cn(MICRO, 'hidden pb-2 text-slate-400 sm:inline dark:text-slate-500')}>
          Workspace
        </span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {CELLS.map(({ label, width, active }) => (
          <div
            key={label}
            className="rounded-lg border border-slate-200/85 bg-[#f7f7fb] px-2.5 py-2.5 dark:border-white/[0.08] dark:bg-[#1d1d26]"
          >
            <p className="truncate text-[10px] font-semibold text-slate-700 dark:text-slate-300">
              {label}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-white/[0.08]">
              <span
                className={cn(
                  'block h-full rounded-full',
                  active ? 'bg-[#5a63df] dark:bg-[#6b74f0]' : 'bg-slate-400/75 dark:bg-slate-400/50'
                )}
                style={{ width }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2.5">
        {ROWS.map(([a, b, primary]) => (
          <div
            key={`${a}-${b}`}
            className="flex h-8 items-center justify-between gap-3 border-b border-slate-100 last:border-0 dark:border-white/[0.06]"
          >
            <div className="flex flex-1 items-center gap-2.5">
              <span
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full',
                  primary ? 'bg-[#5a63df] dark:bg-[#6b74f0]' : 'bg-slate-400 dark:bg-slate-500'
                )}
              />
              <span
                className="h-2 rounded bg-slate-300/90 dark:bg-white/22"
                style={{ width: `${a}%` }}
              />
              <span
                className="h-2 rounded bg-slate-200 dark:bg-white/10"
                style={{ width: `${b}%` }}
              />
            </div>
            <span className="h-3 w-11 shrink-0 rounded-full border border-slate-200/90 bg-slate-100 dark:border-white/10 dark:bg-white/[0.05]" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Beside the sign-in form: what an owner does in the panel, in three plain lines.
export function PanelShowcase() {
  return (
    <aside
      aria-label="What the institution panel does"
      className="relative hidden flex-col justify-between gap-10 overflow-hidden rounded-[15px] border border-slate-200/90 bg-linear-to-b from-white via-[#fafafd] to-[#f1f2f8] p-9 text-slate-900 lg:flex dark:border-white/[0.07] dark:bg-none dark:bg-[#14131b] dark:text-slate-100"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(90,99,223,0.14)_1px,transparent_0)] bg-size-[18px_18px] [mask-image:radial-gradient(ellipse_95%_85%_at_70%_20%,black_30%,transparent_100%)] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(90,99,223,0.09),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(90,99,223,0.15),transparent_70%)]"
      />
      <div className="relative z-10">
        <div className="flex items-center gap-2">
          <span className="h-3 w-[2.5px] rounded-full bg-[#5a63df]" aria-hidden="true" />
          <span className={cn(MICRO, 'text-slate-500 dark:text-slate-400')}>
            Institution Workspace
          </span>
        </div>
        <p className="mt-3 text-balance text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-slate-950 dark:text-white">
          Run your centre’s IELTS seats in one place.
        </p>
        <ul className="mt-7 space-y-3.5">
          {POINTS.map(([Icon, text]) => (
            <li
              key={text}
              className="flex items-center gap-3.5 text-[14.5px] leading-snug text-slate-700 dark:text-slate-300"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-[#5a63df] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#98a0ff] dark:shadow-none">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="relative z-10">
        <PanelOutline />
      </div>
    </aside>
  );
}

export default PanelShowcase;
