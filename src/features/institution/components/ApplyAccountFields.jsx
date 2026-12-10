import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PasswordField } from './entry/AuthFields';
import { PASSWORD_CHECKS } from '../services/passwordStrength';

const CHECK_TONE = {
  ok: {
    text: 'font-semibold text-[rgb(var(--signal-ok))]',
    dot: 'border-[rgb(var(--signal-ok))] bg-[rgb(var(--signal-ok))] text-white',
    Icon: Check,
  },
  fault: {
    text: 'font-semibold text-[rgb(var(--signal-fault))]',
    dot: 'border-[rgb(var(--signal-fault))] bg-[rgb(var(--signal-fault))] text-white',
    Icon: X,
  },
  idle: {
    text: 'text-slate-500 dark:text-slate-400',
    dot: 'border-slate-300 dark:border-white/20',
    Icon: null,
  },
};

// Empty: grey. A failed "Hard to guess" turns red at once; the other rules stay grey until met.
function checkTone(label, password, test) {
  if (!password) return 'idle';
  if (test(password)) return 'ok';
  return label === 'Hard to guess' ? 'fault' : 'idle';
}

function CheckItem({ label, tone }) {
  const { text, dot, Icon } = CHECK_TONE[tone];
  return (
    <li className={cn('inline-flex items-center gap-1 transition-colors', text)}>
      <span
        aria-hidden="true"
        className={cn(
          'flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors',
          dot
        )}
      >
        {Icon && <Icon className="h-2.5 w-2.5" strokeWidth={3} />}
      </span>
      <span>{label}</span>
    </li>
  );
}

function PasswordChecks({ password, refused }) {
  return (
    <ul
      aria-label="Password rules"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium"
    >
      {PASSWORD_CHECKS.map(([label, test]) => (
        <CheckItem
          key={label}
          label={label}
          tone={refused && label === 'Hard to guess' ? 'fault' : checkTone(label, password, test)}
        />
      ))}
    </ul>
  );
}

function PasswordProblem({ message }) {
  if (!message) return null;
  return (
    <p
      id="password-problem"
      role="alert"
      className="border-t border-[rgb(var(--signal-fault)/0.2)] pt-2.5 text-[12.5px] leading-relaxed text-[rgb(var(--signal-fault))]"
    >
      {message}
    </p>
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
export function ApplyAccountFields({ signedInEmail, problem = '', onPasswordChange }) {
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
    <div
      className={cn(
        'space-y-3 rounded-xl border bg-[#f7f7fb] p-3.5 transition-colors sm:col-span-2 dark:bg-white/[0.025]',
        problem
          ? 'border-[rgb(var(--signal-fault)/0.45)]'
          : 'border-slate-200/90 dark:border-white/[0.08]'
      )}
    >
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
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? 'password-problem' : undefined}
          onChange={(e) => {
            setPassword(e.target.value);
            onPasswordChange?.();
          }}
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
          onChange={(e) => {
            setConfirmation(e.target.value);
            onPasswordChange?.();
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <PasswordChecks password={password} refused={Boolean(problem)} />
        <MatchNote password={password} confirmation={confirmation} />
      </div>
      <PasswordProblem message={problem} />
    </div>
  );
}

export default ApplyAccountFields;
