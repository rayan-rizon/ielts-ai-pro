import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MailCheck, UserCheck, Clock } from 'lucide-react';
import { EntryCard } from './entry/EntryShell';
import { TEXT_LINK } from './entry/AuthFields';
import { EmailSignInLink } from './EmailSignInLink';

const STATES = {
  verify: {
    icon: MailCheck,
    title: 'Confirm your email',
    body: (email) =>
      `We sent a link to ${email}. Open it and your institution panel opens straight away. Free pilot seats follow a quick review, usually within 24 hours.`,
  },
  existing: {
    icon: UserCheck,
    title: 'You already have an account',
    body: (email) =>
      `${email} already has an IELTS AI Pro account. Sign in to open your institution panel. If you usually use Google, get a sign-in link by email instead.`,
  },
  review: {
    icon: Clock,
    title: 'Request received',
    body: (email) =>
      `We saved your request for ${email}. Sign in with that email to open your institution panel.`,
  },
};

// What the applicant sees after submitting, when the panel cannot open yet.
export function RequestSubmitted({ state, email }) {
  const copy = STATES[state] || STATES.review;
  const Icon = copy.icon;
  return (
    <EntryCard
      role="status"
      aria-label={copy.title}
      className="space-y-6 p-5 sm:p-7 lg:border-0 lg:bg-none lg:bg-transparent lg:p-0 dark:lg:bg-none"
    >
      <Icon className="h-7 w-7 text-[#5a63df] dark:text-[#bfc3ff]" aria-hidden="true" />
      <div className="space-y-2">
        <h1 className="text-balance text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[32px] dark:text-slate-50">
          {copy.title}
        </h1>
        <p className="max-w-[60ch] text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          {copy.body(email)}
        </p>
      </div>
      {state !== 'verify' && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 text-sm">
          <Link
            to="/institution/login"
            viewTransition
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#5a63df] px-5 font-bold text-white hover:bg-[#4d55c7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5a63df]/25"
          >
            Sign in to your panel
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <EmailSignInLink email={email} destination="/institution" />
        </div>
      )}
      {state === 'verify' && (
        <p className="border-t border-[#eceafa] pt-5 text-sm text-slate-600 dark:border-white/[0.07] dark:text-slate-300">
          No email after a few minutes? Check spam, or{' '}
          <Link className={TEXT_LINK} to="/institution/login" viewTransition>
            sign in
          </Link>{' '}
          once you have confirmed.
        </p>
      )}
    </EntryCard>
  );
}

export default RequestSubmitted;
