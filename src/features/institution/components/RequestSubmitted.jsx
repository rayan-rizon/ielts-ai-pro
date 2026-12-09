import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MailCheck, UserCheck, Clock } from 'lucide-react';
import { PANEL } from '@/features/dashboard/components/primitives';
import { cn } from '@/lib/cn';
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
    <section role="status" aria-label={copy.title} className={cn(PANEL, 'space-y-5 p-6 sm:p-8')}>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#5a63df]/10 text-[#5a63df] dark:text-[#bfc3ff]">
        <Icon className="h-5 w-5" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{copy.title}</h1>
        <p className="max-w-xl text-sm leading-relaxed text-stone-600 dark:text-stone-300">
          {copy.body(email)}
        </p>
      </div>
      {state !== 'verify' && (
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Link
            to="/institution/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#5a63df] px-4 font-bold text-white hover:bg-[#4d55c7]"
          >
            Sign in to your panel
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <EmailSignInLink email={email} destination="/institution" />
        </div>
      )}
      {state === 'verify' && (
        <p className="text-xs text-stone-500 dark:text-stone-400">
          No email after a few minutes? Check spam, or{' '}
          <Link className="font-semibold text-[#5a63df] hover:underline" to="/institution/login">
            sign in
          </Link>{' '}
          once you have confirmed.
        </p>
      )}
    </section>
  );
}

export default RequestSubmitted;
