import React, { useState } from 'react';
import { LinkSent } from '../EmailSignInLink';
import { VALID_EMAIL, sendLink, useCountdown } from '../../services/emailLink';
import { Notice, PrimaryButton, TEXT_LINK, TextField } from './AuthFields';
import { StepTransition } from './EntryMotion';

// A resend in flight keeps the sent panel on screen.
const isShowingSent = (state, left) => state === 'sent' || (state === 'sending' && left > 0);

// The passwordless path on its own step: one email field, then "check your inbox" in its place.
export function EmailLinkForm({ email, onEmail, destination, locked, onBack }) {
  const [state, setState] = useState('idle');
  const [left, startCountdown] = useCountdown();

  const send = async () => {
    setState('sending');
    const ok = await sendLink(email.trim(), destination);
    setState(ok ? 'sent' : 'failed');
    if (ok) startCountdown();
  };

  const submit = (e) => {
    e.preventDefault();
    if (!VALID_EMAIL.test(email.trim())) return setState('invalid');
    return send();
  };

  const back = (
    <button type="button" className={`${TEXT_LINK} text-sm`} onClick={onBack}>
      Sign in with a password instead
    </button>
  );

  const showSent = isShowingSent(state, left);

  return (
    <StepTransition stepKey={showSent ? 'sent' : 'form'} direction={showSent ? 1 : -1}>
      {showSent ? (
        <div className="mt-7 space-y-6">
          <LinkSent
            email={email.trim()}
            left={left}
            resending={state === 'sending'}
            onResend={send}
            onReset={() => setState('idle')}
          />
          {back}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-7 space-y-5" noValidate>
          {state === 'invalid' && (
            <Notice tone="error">Enter the email address you sign in with.</Notice>
          )}
          {state === 'failed' && (
            <Notice tone="error">The link could not be sent. Wait a minute and try again.</Notice>
          )}
          <TextField
            id="institution-link-email"
            label="Email address"
            type="email"
            autoComplete="email"
            autoFocus={!locked}
            required
            value={email}
            readOnly={locked}
            onChange={(e) => onEmail(e.target.value)}
          />
          <PrimaryButton
            busy={state === 'sending'}
            busyLabel="Sending link…"
            disabled={state === 'sending'}
          >
            Email me a sign-in link
          </PrimaryButton>
          {back}
        </form>
      )}
    </StepTransition>
  );
}

export default EmailLinkForm;
