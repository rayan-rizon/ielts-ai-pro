import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { saveRequestedDestination } from '@/features/auth/utils/authDestination';

// Passwordless sign-in for people who have an account but no password (for example, they signed
// up with Google). The emailed link signs them in and returns them to `destination`.
export function EmailSignInLink({ email, destination, disabled }) {
  const [state, setState] = useState('idle');
  const send = async () => {
    if (!email) {
      setState('missing');
      return;
    }
    setState('sending');
    saveRequestedDestination(destination, { crossTab: true });
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/institution/login`,
      },
    });
    setState(error ? 'failed' : 'sent');
  };
  if (state === 'sent')
    return (
      <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
        Sign-in link sent to <span className="font-semibold">{email}</span>. Open it on this device
        to continue.
      </p>
    );
  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={disabled || state === 'sending'}
        onClick={send}
        className="inline-flex items-center gap-1.5 font-semibold text-[#5a63df] hover:underline disabled:opacity-60 dark:text-[#bfc3ff]"
      >
        <Mail className="h-3.5 w-3.5" />
        {state === 'sending' ? 'Sending…' : 'Email me a sign-in link instead'}
      </button>
      {state === 'missing' && (
        <p role="alert" className="text-[11px] text-[rgb(var(--signal-fault))]">
          Enter your email first.
        </p>
      )}
      {state === 'failed' && (
        <p role="alert" className="text-[11px] text-[rgb(var(--signal-fault))]">
          The link could not be sent. Wait a minute and try again.
        </p>
      )}
    </div>
  );
}

export default EmailSignInLink;
