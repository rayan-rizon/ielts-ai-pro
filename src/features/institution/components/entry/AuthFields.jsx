import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export const FIELD =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 caret-[#5a63df] outline-none transition-colors placeholder:text-slate-400 hover:border-slate-400 focus:border-[#5a63df] focus:ring-3 focus:ring-[#5a63df]/15 read-only:bg-slate-100 read-only:text-slate-600 disabled:opacity-60 dark:border-white/15 dark:bg-[#18181f] dark:text-slate-100 dark:hover:border-white/25 dark:read-only:bg-white/[0.03]';

export const TEXT_LINK =
  'font-semibold text-[#4d56cf] no-underline transition-colors hover:text-[#3b44b5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] rounded-sm disabled:opacity-50 dark:text-[#bfc3ff] dark:hover:text-white';

export function FieldLabel({ htmlFor, children }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1 block text-[13px] font-bold text-slate-800 dark:text-slate-200"
    >
      {children}
    </label>
  );
}

export function TextField({ id, label, hint, className, ...input }) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input id={id} className={cn(FIELD, className)} {...input} />
      {hint && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function PasswordField({ id, label, visible, onToggleVisible, hint, ...input }) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={cn(FIELD, 'pr-11')}
          {...input}
        />
        {onToggleVisible && (
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={onToggleVisible}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-[#f4f3fb] hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:hover:bg-white/5 dark:hover:text-slate-200"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function PrimaryButton({ busy, busyLabel = 'Please wait…', children, className, ...props }) {
  return (
    <button
      type="submit"
      className={cn(
        'flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#5a63df] px-4 text-sm font-bold text-white shadow-[0_1px_2px_rgba(15,23,42,0.14)] transition-all hover:bg-[#4b53cf] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5a63df]/25 active:scale-[0.99] active:bg-[#444bc0] disabled:cursor-not-allowed disabled:opacity-55',
        className
      )}
      {...props}
    >
      {busy ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{busyLabel}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Notice({ tone = 'info', children }) {
  const reduced = useReducedMotion();
  return (
    <motion.p
      role={tone === 'error' ? 'alert' : 'status'}
      initial={reduced ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'rounded-lg border px-3.5 py-3 text-sm leading-relaxed',
        tone === 'error'
          ? 'border-[rgb(var(--signal-fault)/0.3)] bg-[rgb(var(--signal-fault)/0.06)] text-[rgb(var(--signal-fault))]'
          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200'
      )}
    >
      {children}
    </motion.p>
  );
}

export function Waiting({ label }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 py-10 text-sm font-semibold text-slate-600 dark:text-slate-300"
    >
      <Loader2 className="h-5 w-5 animate-spin text-[#5a63df]" />
      <span>{label}</span>
    </div>
  );
}
