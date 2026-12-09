import React from 'react';
import { Lock } from 'lucide-react';
import { MICRO } from '@/features/dashboard/components/primitives';
import { cn } from '@/lib/cn';

// Account step of the request form: a password for new applicants, or who they are signed in as.
export function ApplyAccountFields({ signedInEmail, inputClass }) {
  if (signedInEmail)
    return (
      <p className="text-xs text-stone-600 sm:col-span-2 dark:text-stone-300">
        Requesting as <span className="font-semibold">{signedInEmail}</span>. Your panel opens as
        soon as you submit.
      </p>
    );
  return (
    <>
      {[
        ['password', 'Create a password', 'new-password'],
        ['password_confirmation', 'Confirm password', 'new-password'],
      ].map(([name, label, autoComplete]) => (
        <div key={name} className="block min-w-0 space-y-1.5">
          <label htmlFor={name} className={cn(MICRO, 'text-stone-500 dark:text-stone-400')}>
            {label}
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
            <input
              id={name}
              name={name}
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete={autoComplete}
              className={cn(inputClass, 'pl-9.5')}
            />
          </div>
        </div>
      ))}
      <p className="-mt-2 text-[11px] text-stone-500 sm:col-span-2 dark:text-stone-400">
        8+ characters with an uppercase letter, a lowercase letter and a number. This becomes your
        institution sign-in.
      </p>
    </>
  );
}

export default ApplyAccountFields;
