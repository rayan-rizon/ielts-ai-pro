import React from 'react';
import { TEXT_LINK } from './AuthFields';

// Below the sign-in button: the other ways in, without competing with it.
export function AuthSecondaryActions({ mode, invite, busy, onMode }) {
  if (mode === 'forgot')
    return (
      <button
        type="button"
        disabled={busy}
        className={`${TEXT_LINK} text-sm`}
        onClick={() => onMode('signin')}
      >
        Back to sign in
      </button>
    );
  if (mode !== 'signin') return null;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <button type="button" disabled={busy} className={TEXT_LINK} onClick={() => onMode('link')}>
          Email me a sign-in link instead
        </button>
        <button
          type="button"
          disabled={busy}
          className={TEXT_LINK}
          onClick={() => onMode('forgot')}
        >
          Forgot password?
        </button>
      </div>
      {invite && invite.has_account !== true && (
        <button type="button" disabled={busy} className={TEXT_LINK} onClick={() => onMode('setup')}>
          First time using this invitation? Set your password
        </button>
      )}
    </div>
  );
}

export default AuthSecondaryActions;
