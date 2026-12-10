import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Building2, MailOpen, PauseCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { cn } from '@/lib/cn';
import { MUTED, PANEL } from '@/features/dashboard/components/primitives';

const PRIMARY =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#5a63df] px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-[#4d55c7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/40 active:scale-[0.99]';
const SECONDARY =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#e4e2f0] bg-white px-3.5 text-[13px] font-semibold text-slate-800 transition-colors hover:border-[#5a63df]/40 hover:text-[#4d56cf] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-100 dark:hover:text-white';

function StateFrame({ icon: Icon, tone = 'accent', title, children, labelledBy }) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(PANEL, 'mx-auto mt-2 max-w-2xl p-6 sm:mt-8 sm:p-8')}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex h-11 w-11 items-center justify-center rounded-xl border',
          tone === 'warn'
            ? 'border-[rgb(var(--signal-warn)/0.3)] bg-[rgb(var(--signal-warn)/0.1)] text-[rgb(var(--signal-warn))]'
            : tone === 'fault'
              ? 'border-[rgb(var(--signal-fault)/0.3)] bg-[rgb(var(--signal-fault)/0.08)] text-[rgb(var(--signal-fault))]'
              : 'border-[#5a63df]/20 bg-[#5a63df]/[0.08] text-[#4d56cf] dark:border-[#8f97ff]/25 dark:bg-[#8f97ff]/[0.12] dark:text-[#c3c7ff]'
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h1
        id={labelledBy}
        className="mt-4 text-balance text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-foreground"
      >
        {title}
      </h1>
      {children}
    </section>
  );
}

function Path({ icon: Icon, title, children, action }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-[#ebeaf7] bg-[#fbfbfe] p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#5a63df] dark:text-[#afb5ff]" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-foreground">{title}</h2>
          <p className={cn(MUTED, 'mt-1 text-[13px] leading-relaxed')}>{children}</p>
        </div>
      </div>
      <div className="mt-auto">{action}</div>
    </li>
  );
}

// Signed in, but no institution is linked to this account: usually the wrong account, or an
// invitation not opened yet.
export function NoInstitution() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const switchAccount = async () => {
    await signOut();
    navigate('/institution/login');
  };
  return (
    <StateFrame
      icon={Building2}
      title="No institution on this account yet"
      labelledBy="no-institution"
    >
      <p className={cn(MUTED, 'mt-2 max-w-[60ch] text-sm leading-relaxed')}>
        {user?.email ? (
          <>
            You are signed in as <span className="font-semibold text-foreground">{user.email}</span>
            , and no institution is linked to it.
          </>
        ) : (
          'No institution is linked to this account.'
        )}
      </p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        <Path
          icon={MailOpen}
          title="You were invited"
          action={
            <button type="button" onClick={switchAccount} className={SECONDARY}>
              Use a different account
            </button>
          }
        >
          Open the invitation email and use its button, or sign in with the address it was sent to.
        </Path>
        <Path
          icon={Building2}
          title="You run a centre"
          action={
            <Link to="/institution/apply" className={PRIMARY}>
              Create institution account
            </Link>
          }
        >
          Set up your centre in about two minutes. You can buy seats as soon as your email is
          confirmed.
        </Path>
      </ul>
      <Link
        to="/dashboard"
        className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4d56cf] hover:text-[#3b44b5] dark:text-[#bfc3ff] dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to learner dashboard
      </Link>
    </StateFrame>
  );
}

export function AccessPaused() {
  return (
    <StateFrame
      icon={PauseCircle}
      tone="warn"
      title="Institution access is paused"
      labelledBy="access-paused"
    >
      <p className={cn(MUTED, 'mt-2 max-w-[60ch] text-sm leading-relaxed')}>
        Your institution panel is turned off for now. Your seats and students are kept. Contact{' '}
        <a
          className="font-semibold text-[#4d56cf] dark:text-[#bfc3ff]"
          href="mailto:support@ieltsai.pro"
        >
          support@ieltsai.pro
        </a>{' '}
        to turn it back on.
      </p>
      <Link to="/dashboard" className={cn(SECONDARY, 'mt-5')}>
        Back to learner dashboard
      </Link>
    </StateFrame>
  );
}

export function LoadError({ message, onRetry }) {
  return (
    <StateFrame
      icon={AlertCircle}
      tone="fault"
      title="Your institution did not load"
      labelledBy="load-error"
    >
      <p className={cn(MUTED, 'mt-2 text-sm leading-relaxed')}>{message}</p>
      <button type="button" onClick={onRetry} className={cn(PRIMARY, 'mt-5')}>
        <RefreshCw className="h-3.5 w-3.5" />
        Try again
      </button>
    </StateFrame>
  );
}
