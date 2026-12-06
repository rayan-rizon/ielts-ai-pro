import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ReiconAlertCircle, ReiconArrowRight, ReiconRefresh } from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import { EASE_OUT } from './pairedTheme';

function ErrorBanner({ error, busy, proceed }) {
  return (
    <AnimatePresence initial={false}>
      {error && (
        <m.div
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgb(var(--signal-fault)/0.35)] bg-[rgb(var(--signal-fault)/0.08)] p-3 text-sm text-[rgb(var(--signal-fault))]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <ReiconAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={proceed}
            disabled={busy}
            className="h-8 gap-1.5 border-[rgb(var(--signal-fault)/0.4)] bg-white text-xs font-semibold text-[rgb(var(--signal-fault))] dark:bg-[#1c1a22]"
          >
            <ReiconRefresh className={cn('h-3 w-3', busy && 'animate-spin')} />
            Try again
          </Button>
        </m.div>
      )}
    </AnimatePresence>
  );
}

function CtaLabel({ busy, invitation }) {
  if (busy) {
    return (
      <>
        <ReiconRefresh className="h-4 w-4 animate-spin" />
        {invitation ? 'Joining…' : 'Creating…'}
      </>
    );
  }
  return (
    <>
      {invitation ? 'Join room' : 'Create invite link'}
      <ReiconArrowRight className="h-4 w-4 transition-transform duration-150 ease-smooth-out group-hover/cta:translate-x-0.5" />
    </>
  );
}

/**
 * One action to create or join a room. Pressing it is the agreement to share
 * scores, which the line under the button states plainly.
 */
export default function PairedEntryCta({ error, busy, loading, invitation, preview, proceed }) {
  const blocked = Boolean(preview && !preview.can_access);
  const disabled = busy || loading || (Boolean(invitation) && !preview);

  return (
    <div className="mt-6 grid gap-3">
      <ErrorBanner error={error} busy={busy} proceed={proceed} />

      {blocked ? (
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3.5 text-sm text-slate-700 dark:text-slate-200">
          You need access to this test to join.{' '}
          <Link
            className="font-bold text-[#5a63df] underline underline-offset-2 dark:text-[#afb5ff]"
            to="/pricing"
          >
            View plans
          </Link>
        </p>
      ) : (
        <>
          <Button
            disabled={disabled}
            onClick={proceed}
            className="group/cta h-12 w-full gap-2 rounded-xl bg-[#5a63df] text-[15px] font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4a52c9] active:scale-[0.98]"
          >
            <CtaLabel busy={busy} invitation={invitation} />
          </Button>
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Your band and score breakdown are shared with your friend. Your answers are not.
          </p>
        </>
      )}
    </div>
  );
}
