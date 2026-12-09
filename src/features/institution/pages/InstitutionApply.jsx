import { Link } from 'react-router-dom';
import {
  Building2,
  User,
  Mail,
  Globe,
  Users,
  ArrowRight,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import DocumentHead from '@/components/shared/DocumentHead';
import InstitutionPublicLayout from '../components/InstitutionPublicLayout';
import { PANEL, MICRO, MUTED } from '@/features/dashboard/components/primitives';
import { useInstitutionRequest } from '../services/useInstitutionRequest';
import { RequestSubmitted } from '../components/RequestSubmitted';
import { ApplyAccountFields } from '../components/ApplyAccountFields';
import { countries } from '@/lib/countries';
import InstitutionApprovalSteps from '../components/InstitutionApprovalSteps';
import { NativeSelect } from '../components/NativeSelect';
import { cn } from '@/lib/cn';

const INPUT =
  'w-full min-w-0 rounded-lg border border-[#e4e2f0] bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all duration-150 focus:border-[#5a63df] focus:ring-2 focus:ring-[#5a63df]/15 hover:border-stone-300 disabled:opacity-60 dark:border-white/10 dark:bg-[#141319] dark:hover:border-white/20 dark:focus:border-[#5a63df]';

function Field({ label, children, htmlFor, optional }) {
  return (
    <div className="block min-w-0 space-y-1.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={htmlFor}
          className={`${MICRO} text-stone-500 dark:text-stone-400 cursor-pointer select-none`}
        >
          {label}
        </label>
        {optional && (
          <span className="text-[10px] font-medium text-stone-400 dark:text-stone-500">
            Optional
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

export default function InstitutionApply() {
  const { user } = useAuth();
  const { busy, outcome, error, submit } = useInstitutionRequest(user);
  const signedInEmail = user?.email;

  return (
    <InstitutionPublicLayout>
      <DocumentHead
        title="Request institution access"
        description="Request Pro and Premium access for your institution’s IELTS students."
        noIndex
        noFollow
      />
      <div className="mx-auto w-full max-w-2xl space-y-6">
        {outcome ? (
          <RequestSubmitted state={outcome.state} email={outcome.email} />
        ) : (
          <>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#5a63df]/20 bg-[#5a63df]/[0.06] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5a63df] dark:border-[#8f97ff]/25 dark:bg-[#8f97ff]/[0.12] dark:text-[#bfc3ff]">
                <Building2 className="h-3 w-3" />
                <span>For IELTS institutions</span>
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                Request institution access
              </h1>
              <p className={`${MUTED} mt-2 text-xs sm:text-sm leading-relaxed max-w-xl`}>
                Create your institution account. Your panel opens as soon as your email is
                confirmed, so you can buy seats and invite students right away. Free pilot seats
                follow a quick review.
              </p>
            </div>

            <div>
              <form
                className={cn(
                  PANEL,
                  'space-y-5 p-5 sm:p-7 border border-stone-200/90 shadow-xs relative'
                )}
                onSubmit={submit}
              >
                <fieldset disabled={busy} className="grid min-w-0 gap-4.5 sm:grid-cols-2">
                  <div className="min-w-0 sm:col-span-2">
                    <Field label="Institution name" htmlFor="institution_name">
                      <div className="relative">
                        <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                        <input
                          id="institution_name"
                          className={cn(INPUT, 'pl-9.5')}
                          name="institution_name"
                          required
                          minLength={2}
                          maxLength={160}
                          autoComplete="organization"
                          placeholder="e.g. Oxford English Academy"
                        />
                      </div>
                    </Field>
                  </div>

                  <Field label="Contact person" htmlFor="contact_name">
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                      <input
                        id="contact_name"
                        className={cn(INPUT, 'pl-9.5')}
                        name="contact_name"
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="name"
                        placeholder="e.g. Dr. Eleanor Vance"
                      />
                    </div>
                  </Field>

                  <Field label="Work email" htmlFor="email">
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                      <input
                        id="email"
                        className={cn(INPUT, 'pl-9.5')}
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        {...(signedInEmail ? { value: signedInEmail, readOnly: true } : {})}
                        placeholder="e.g. director@oxfordacademy.org"
                      />
                    </div>
                  </Field>

                  <Field label="Country" htmlFor="country">
                    <NativeSelect
                      id="country"
                      name="country"
                      aria-label="Country"
                      required
                      defaultValue=""
                      autoComplete="country-name"
                      icon={Globe}
                      className="h-10 text-sm"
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
                  </Field>

                  <Field label="Expected student seats" htmlFor="expected_seats">
                    <div className="relative">
                      <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                      <input
                        id="expected_seats"
                        className={cn(INPUT, 'pl-9.5 font-mono')}
                        name="expected_seats"
                        type="number"
                        min={1}
                        max={100000}
                        step={1}
                        required
                        placeholder="e.g. 50"
                      />
                    </div>
                  </Field>

                  <ApplyAccountFields signedInEmail={signedInEmail} inputClass={INPUT} />

                  <div className="min-w-0 sm:col-span-2">
                    <Field label="Message (optional)" htmlFor="message" optional>
                      <textarea
                        id="message"
                        className={cn(
                          INPUT,
                          'min-h-[96px] py-2.5 resize-y text-xs sm:text-sm leading-relaxed'
                        )}
                        rows={3}
                        name="message"
                        maxLength={2000}
                        placeholder="Tell us about your student numbers, test targets, or specific onboarding timeline..."
                      />
                    </Field>
                  </div>

                  <div className="hidden" aria-hidden="true">
                    <label>
                      Website
                      <input name="website" tabIndex={-1} autoComplete="off" />
                    </label>
                  </div>
                </fieldset>

                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-[rgb(var(--signal-fault))]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className={cn(
                    'group flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#5a63df] px-4 text-sm font-bold text-white shadow-xs transition-all duration-200 cursor-pointer',
                    'hover:bg-[#4d55c7] hover:-translate-y-0.5 active:scale-[0.99] active:translate-y-0',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2',
                    'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0'
                  )}
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating your account…</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {signedInEmail ? 'Open my institution panel' : 'Create institution account'}
                      </span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>

                {/* Account & Verification Notice */}
                <div className="flex items-start gap-2.5 rounded-lg border border-stone-200/80 bg-stone-50/70 p-3 text-left dark:border-white/[0.07] dark:bg-white/[0.03]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#5a63df] dark:text-[#bfc3ff] mt-0.5" />
                  <div className="space-y-0.5 text-xs text-stone-600 dark:text-stone-300">
                    <p className="font-semibold text-stone-800 dark:text-stone-200">
                      No payment to start
                    </p>
                    <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
                      You only pay if you buy seats. Our team reviews each new institution for free
                      pilot seats, usually within 24 hours.
                    </p>
                  </div>
                </div>
              </form>
            </div>

            <section aria-label="Approval process" className={cn(PANEL, 'p-5 sm:p-6')}>
              <InstitutionApprovalSteps />
            </section>

            <p className={`${MUTED} text-center text-xs`}>
              Already approved or invited?{' '}
              <Link
                className="font-bold text-[#5a63df] hover:underline dark:text-[#bfc3ff]"
                to="/institution/login"
              >
                Sign in to your institution
              </Link>
            </p>
          </>
        )}
      </div>
    </InstitutionPublicLayout>
  );
}
