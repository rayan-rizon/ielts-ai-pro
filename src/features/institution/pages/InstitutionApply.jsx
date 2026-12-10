import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import DocumentHead from '@/components/shared/DocumentHead';
import { MICRO } from '@/features/dashboard/components/primitives';
import { countries } from '@/lib/countries';
import { cn } from '@/lib/cn';
import { preloadInstitutionEntryRoute } from '../services/entry';
import { useInstitutionRequest } from '../services/useInstitutionRequest';
import { RequestSubmitted } from '../components/RequestSubmitted';
import { ApplyAccountFields } from '../components/ApplyAccountFields';
import { NativeSelect } from '../components/NativeSelect';
import { EntryCard, EntryShell } from '../components/entry/EntryShell';
import {
  FIELD,
  FieldLabel,
  Notice,
  PrimaryButton,
  TEXT_LINK,
  TextField,
} from '../components/entry/AuthFields';

const STEP_FOR_OUTCOME = { verify: 1, existing: 0, review: 0 };

function RequestFields({ busy, signedInEmail, passwordError, onPasswordChange }) {
  return (
    <fieldset disabled={busy} className="grid min-w-0 gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <TextField
          id="institution_name"
          name="institution_name"
          label="Institution name"
          required
          minLength={2}
          maxLength={160}
          autoComplete="organization"
          placeholder="Northbridge IELTS Academy"
        />
      </div>
      <TextField
        id="contact_name"
        name="contact_name"
        label="Contact person"
        required
        minLength={2}
        maxLength={120}
        autoComplete="name"
        placeholder="Your full name"
      />
      <TextField
        id="email"
        name="email"
        type="email"
        label="Work email"
        required
        maxLength={254}
        autoComplete="email"
        placeholder="director@yourcentre.com"
        {...(signedInEmail ? { value: signedInEmail, readOnly: true } : {})}
      />
      <div className="min-w-0">
        <FieldLabel htmlFor="country">Country</FieldLabel>
        <NativeSelect
          id="country"
          name="country"
          aria-label="Country"
          required
          defaultValue=""
          autoComplete="country-name"
          icon={Globe}
          className="h-10 rounded-lg border-slate-300 text-sm hover:border-slate-400 dark:border-white/15 dark:bg-[#18181f]"
          placeholder="Select a country"
          searchable
        >
          <option value="" disabled>
            Select a country
          </option>
          {countries.map(({ code, name }) => (
            <option key={code} value={name}>
              {name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <TextField
        id="expected_seats"
        name="expected_seats"
        type="number"
        label="Expected student seats"
        min={1}
        max={100000}
        step={1}
        required
        inputMode="numeric"
        className="font-mono tabular-nums"
        placeholder="50"
      />
      <ApplyAccountFields
        signedInEmail={signedInEmail}
        problem={passwordError}
        onPasswordChange={onPasswordChange}
      />
      <div className="sm:col-span-2">
        <FieldLabel htmlFor="message">
          Anything we should know{' '}
          <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
        </FieldLabel>
        <textarea
          id="message"
          name="message"
          rows={2}
          maxLength={2000}
          placeholder="Batch sizes, exam dates, or when you want students to start."
          className={`${FIELD} h-auto min-h-[68px] resize-y py-2 leading-relaxed`}
        />
      </div>
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
    </fieldset>
  );
}

function RequestForm({ signedInEmail, request }) {
  const { busy, error, passwordError, clearPasswordError, submit } = request;
  return (
    <EntryCard
      aria-labelledby="institution-request-heading"
      className="p-5 sm:p-7 lg:border-0 lg:bg-none lg:bg-transparent lg:p-0 dark:lg:bg-none"
    >
      <p className={cn(MICRO, 'mb-2 flex items-center gap-2 text-[#4d56cf] dark:text-[#9ca3ff]')}>
        <span className="h-0.5 w-3.5 rounded-full bg-current" aria-hidden="true" />
        <span>Institution account</span>
      </p>
      <h1
        id="institution-request-heading"
        className="text-balance text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-slate-950 sm:text-[27px] dark:text-white"
      >
        Create your institution account
      </h1>
      <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        Your panel opens once your email is confirmed. You only pay if you buy seats.
      </p>
      <form onSubmit={submit} className="mt-5">
        <RequestFields
          busy={busy}
          signedInEmail={signedInEmail}
          passwordError={passwordError}
          onPasswordChange={clearPasswordError}
        />
        <div className="mt-5 space-y-2.5">
          {error && <Notice tone="error">{error}</Notice>}
          <PrimaryButton busy={busy} busyLabel="Creating your account…" disabled={busy}>
            {signedInEmail ? 'Open my institution panel' : 'Create institution account'}
          </PrimaryButton>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Free pilot seat review within 24 hours. You can buy seats immediately.
          </p>
        </div>
      </form>
      <p className="mt-5 border-t border-slate-200 pt-4 text-sm text-slate-600 dark:border-white/[0.08] dark:text-slate-300">
        Already have an institution account?{' '}
        <Link
          className={TEXT_LINK}
          to="/institution/login"
          viewTransition
          onMouseEnter={() => preloadInstitutionEntryRoute('/institution/login')}
          onFocus={() => preloadInstitutionEntryRoute('/institution/login')}
        >
          Sign in to your institution
        </Link>
      </p>
    </EntryCard>
  );
}

export default function InstitutionApply() {
  const { user } = useAuth();
  const request = useInstitutionRequest(user);
  const { outcome } = request;
  useEffect(() => {
    preloadInstitutionEntryRoute('/institution/login');
  }, []);
  return (
    <EntryShell
      journey="request"
      context={{ creating: true }}
      current={outcome ? (STEP_FOR_OUTCOME[outcome.state] ?? 0) : 0}
      wide={!outcome}
    >
      <DocumentHead
        title="Create an institution account"
        description="Create an institution account to buy Pro and Premium IELTS seats for your students."
        noIndex
        noFollow
      />
      {outcome ? (
        <RequestSubmitted state={outcome.state} email={outcome.email} />
      ) : (
        <RequestForm signedInEmail={user?.email} request={request} />
      )}
    </EntryShell>
  );
}
