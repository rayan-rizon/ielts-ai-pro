import React, { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { VALID_EMAIL, sendLink, useCountdown } from '../services/emailLink';
import { TEXT_LINK } from './entry/AuthFields';

// What the person sees after the link is sent: where it went, how to use it, and how to retry.
export function LinkSent({ email, left, resending, onResend, onReset }) {
  return (
    <div
      role="status"
      aria-label="Sign-in link sent"
      className="w-full rounded-xl border border-[#e4e2f0] bg-[#f7f6fd] p-4 dark:border-white/10 dark:bg-white/[0.03]"
    >
      <div className="flex items-start gap-3">
        <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#5a63df]" aria-hidden="true" />
        <div className="min-w-0 space-y-1 text-sm">
          <p className="font-bold text-slate-900 dark:text-slate-50">Check your inbox</p>
          <p className="text-slate-600 dark:text-slate-300">
            Sign-in link sent to <span className="break-all font-semibold">{email}</span>. Open it
            on this device to continue. It works once.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 pl-8 text-sm">
        <button
          type="button"
          className={TEXT_LINK}
          disabled={left > 0 || resending}
          onClick={onResend}
        >
          {resending ? 'Sending…' : left > 0 ? `Resend in ${left}s` : 'Resend link'}
        </button>
        <button type="button" className={TEXT_LINK} onClick={onReset}>
          Use a different email
        </button>
      </div>
    </div>
  );
}

function focusField(id) {
  if (id) document.getElementById(id)?.focus();
}

const ERRORS = {
  missing: 'Enter your email address above first.',
  failed: 'The link could not be sent. Wait a minute and try again.',
};

function SendLinkButton({ state, disabled, onSend }) {
  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={disabled || state === 'sending'}
        onClick={onSend}
        className={TEXT_LINK}
      >
        {state === 'sending' ? 'Sending…' : 'Email me a sign-in link instead'}
      </button>
      {ERRORS[state] && (
        <p role="alert" className="text-xs text-[rgb(var(--signal-fault))]">
          {ERRORS[state]}
        </p>
      )}
    </div>
  );
}

// Passwordless sign-in for people who have an account but no password (for example, they signed
// up with Google). The emailed link signs them in and returns them to `destination`.
export function EmailSignInLink({ email, destination, disabled, emailFieldId }) {
  const [state, setState] = useState('idle');
  const [left, startCountdown] = useCountdown();

  const send = async () => {
    if (!VALID_EMAIL.test(email || '')) {
      setState('missing');
      focusField(emailFieldId);
      return;
    }
    setState('sending');
    const ok = await sendLink(email, destination);
    setState(ok ? 'sent' : 'failed');
    if (ok) startCountdown();
  };

  const reset = () => {
    setState('idle');
    focusField(emailFieldId);
  };

  const showSent = state === 'sent' || (state === 'sending' && left > 0);
  if (showSent)
    return (
      <LinkSent
        email={email}
        left={left}
        resending={state === 'sending'}
        onResend={send}
        onReset={reset}
      />
    );
  return <SendLinkButton state={state} disabled={disabled} onSend={send} />;
}

export default EmailSignInLink;
