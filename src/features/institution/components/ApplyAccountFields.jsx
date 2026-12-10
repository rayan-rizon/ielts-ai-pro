import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PasswordField } from './entry/AuthFields';

const PASSWORD_CHECKS = [
  ['8+ chars', (v) => v.length >= 8],
  ['Uppercase', (v) => /[A-Z]/.test(v)],
  ['Lowercase', (v) => /[a-z]/.test(v)],
  ['Number', (v) => /\d/.test(v)],
];

function CheckItem({ label, met }) {
  return (
    <li
      className={cn(
        'inline-flex items-center gap-1 transition-colors',
        met ? 'font-semibold text-[rgb(var(--signal-ok))]' : 'text-slate-500 dark:text-slate-400'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors',
          met
            ? 'border-[rgb(var(--signal-ok))] bg-[rgb(var(--signal-ok))] text-white'
            : 'border-slate-300 dark:border-white/20'
        )}
      >
        {met && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
      <span>{label}</span>
    </li>
  );
}

function PasswordChecks({ password }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium">
      {PASSWORD_CHECKS.map(([label, test]) => (
        <CheckItem key={label} label={label} met={password.length > 0 && test(password)} />
      ))}
    </ul>
  );
}

function MatchNote({ password, confirmation }) {
  if (!confirmation) return null;
  const matches = password === confirmation;
  return (
    <span
      className={cn(
        'text-[11px] font-semibold',
        matches ? 'text-[rgb(var(--signal-ok))]' : 'text-[rgb(var(--signal-fault))]'
      )}
    >
      {matches ? 'Passwords match' : 'Does not match'}
    </span>
  );
}

// Account step of the request form: a grouped password panel for new applicants, or signed-in badge.
export function ApplyAccountFields({ signedInEmail }) {
  const [visible, setVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  if (signedInEmail)
    return (
      <p className="rounded-lg border border-slate-200/90 bg-[#f7f7fb] px-3.5 py-2.5 text-sm text-slate-600 sm:col-span-2 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-300">
        Requesting as{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-50">{signedInEmail}</span>.
        Your panel opens as soon as you submit.
      </p>
    );

  return (
    <div className="space-y-3 rounded-xl border border-slate-200/90 bg-[#f7f7fb] p-3.5 sm:col-span-2 dark:border-white/[0.08] dark:bg-white/[0.025]">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <PasswordField
          id="password"
          name="password"
          label="Create a password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          value={password}
          visible={visible}
          onToggleVisible={() => setVisible(!visible)}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          id="password_confirmation"
          name="password_confirmation"
          label="Confirm password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          value={confirmation}
          visible={visible}
          onToggleVisible={() => setVisible(!visible)}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <PasswordChecks password={password} />
        <MatchNote password={password} confirmation={confirmation} />
      </div>
    </div>
  );
}

export default ApplyAccountFields;
