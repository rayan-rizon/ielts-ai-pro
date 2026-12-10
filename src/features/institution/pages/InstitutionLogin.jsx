import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { User } from '@/features/auth/services/User';
import { signUpSchema, validateField } from '@/lib/validations';
import DocumentHead from '@/components/shared/DocumentHead';
import {
  clearRequestedDestination,
  saveRequestedDestination,
} from '@/features/auth/utils/authDestination';
import { clearAdminAccess } from '@/features/auth/utils/adminAccess';
import { MICRO } from '@/features/dashboard/components/primitives';
import { cn } from '@/lib/cn';
import { SmoothHeight, StepTransition } from '../components/entry/EntryMotion';
import { EntryCard, EntryShell } from '../components/entry/EntryShell';
import {
  Notice,
  PasswordField,
  PrimaryButton,
  TEXT_LINK,
  TextField,
  Waiting,
} from '../components/entry/AuthFields';
import { AuthSecondaryActions } from '../components/entry/AuthSecondaryActions';
import { PanelShowcase } from '../components/entry/PanelShowcase';
import { EmailLinkForm } from '../components/entry/EmailLinkForm';
import { institutionDestination, preloadInstitutionEntryRoute } from '../services/entry';
import { institutionInvitationRequest } from '../services/institutions';
import { institutionLoginCopy } from './institutionLoginCopy';

export default function InstitutionLogin() {
  const { user, loading, authCheckComplete, signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const recovery = params.get('recovery') === '1';
  const destination = institutionDestination(location);
  const token = destination.startsWith('/institution/accept?')
    ? new URLSearchParams(destination.split('?')[1]).get('token')
    : null;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState('signin');
  const [direction, setDirection] = useState(1);
  const [invite, setInvite] = useState(null);
  const [checking, setChecking] = useState(Boolean(token));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const inFlight = useRef(false);

  useEffect(() => {
    clearAdminAccess();
    preloadInstitutionEntryRoute('/institution/apply');
  }, []);
  useEffect(() => {
    setMode('signin');
    setPassword('');
    setConfirmation('');
    setError('');
    setInfo('');
  }, [location.key]);
  useEffect(() => {
    if (user && authCheckComplete && !recovery) {
      clearRequestedDestination();
      navigate(destination, { replace: true });
    }
  }, [user, authCheckComplete, recovery, destination, navigate]);
  useEffect(() => {
    setInvite(null);
    if (!token || recovery || user) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    setChecking(true);
    institutionInvitationRequest('invitation_info', { token })
      .then((details) => {
        if (!cancelled) {
          setInvite(details);
          setEmail(details.email);
          // New email: open on "create a password". Existing account: sign in.
          setMode(details.has_account === false ? 'setup' : 'signin');
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, recovery, user]);

  const submit = async (e) => {
    e.preventDefault();
    if (inFlight.current) return;
    setError('');
    setInfo('');
    if (mode === 'setup' || recovery) {
      const validation = validateField(signUpSchema.shape.password, password);
      if (!validation.valid) {
        setError(validation.error);
        return;
      }
      if (password.length > 128) {
        setError('Use a password with at most 128 characters.');
        return;
      }
      if (password !== confirmation) {
        setError('Passwords do not match.');
        return;
      }
    }
    inFlight.current = true;
    setBusy(true);
    try {
      if (recovery) {
        if (!user) throw new Error('This reset link has expired. Request a new link.');
        await User.updatePassword(password);
        clearRequestedDestination();
        navigate(destination, { replace: true });
      } else if (mode === 'forgot') {
        saveRequestedDestination(destination, { crossTab: true });
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/institution/login?recovery=1`,
        });
        if (resetError) throw resetError;
        setInfo(
          'If this email has an account, a password reset link is on its way. Check your inbox.'
        );
      } else {
        let recipient = email.trim();
        if (mode === 'setup') {
          const result = await institutionInvitationRequest('invitation_setup', {
            token,
            password,
          });
          if (result.existing_account) {
            setMode('signin');
            setPassword('');
            setConfirmation('');
            setInfo(
              'Your invited email already has an account. Sign in with its password, or use Forgot password.'
            );
            return;
          }
          recipient = result.email;
        }
        saveRequestedDestination(destination);
        const signedIn = await signIn(recipient, password);
        if (!signedIn) throw new Error('Unable to sign in. Please check your email and password.');
        clearRequestedDestination();
        navigate(destination, { replace: true });
      }
    } catch (e) {
      setError(e.message || 'Unable to continue. Please try again.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const changeMode = (next) => {
    setDirection(next === 'signin' ? -1 : 1);
    setMode(next);
    setPassword('');
    setConfirmation('');
    setError('');
    setInfo('');
  };
  const copy = institutionLoginCopy({ recovery, mode, invite });
  const heading = copy.heading;

  const journeyContext = invite
    ? { institutionName: invite.institution_name, email: invite.email, kind: invite.kind }
    : undefined;
  const waitingLabel = checking
    ? 'Checking your invitation…'
    : user && !recovery
      ? 'Signing you in…'
      : 'Loading…';

  return (
    <EntryShell
      journey={invite ? 'invite' : null}
      current={0}
      context={journeyContext}
      showcase={invite || recovery ? null : <PanelShowcase />}
    >
      <DocumentHead
        title={heading}
        description="Sign in to your institution panel or create an institution account."
        noIndex
        noFollow
      />
      <EntryCard
        aria-labelledby="institution-auth-heading"
        className={
          invite
            ? 'p-5 sm:p-7 lg:border-0 lg:bg-none lg:bg-transparent lg:p-0 dark:lg:bg-none'
            : recovery
              ? undefined
              : 'border-0 bg-none bg-transparent p-0 sm:p-0 dark:bg-none'
        }
      >
        <p
          className={cn(MICRO, 'mb-2.5 flex items-center gap-2 text-[#4d56cf] dark:text-[#9ca3ff]')}
        >
          <span className="h-0.5 w-3.5 rounded-full bg-current" aria-hidden="true" />
          <span>
            {invite
              ? 'Institution invitation'
              : recovery
                ? 'Password recovery'
                : 'Institution portal'}
          </span>
        </p>
        <SmoothHeight>
          <StepTransition stepKey={mode} direction={direction}>
            <h1
              id="institution-auth-heading"
              className="text-balance text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-slate-950 sm:text-[30px] dark:text-white"
            >
              {heading}
            </h1>
            <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600 dark:text-slate-300">
              {copy.subtitle}
            </p>
            {loading || checking || (user && !recovery) ? (
              <Waiting label={waitingLabel} />
            ) : mode === 'link' ? (
              <EmailLinkForm
                email={email}
                onEmail={setEmail}
                destination={destination}
                locked={Boolean(invite)}
                onBack={() => changeMode('signin')}
              />
            ) : (
              <form onSubmit={submit} className="mt-7 space-y-5">
                {error && <Notice tone="error">{error}</Notice>}
                {info && <Notice>{info}</Notice>}
                {!recovery && (
                  <TextField
                    id="institution-email"
                    label="Email address"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    readOnly={Boolean(invite)}
                    disabled={busy}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                )}
                {mode !== 'forgot' && (
                  <PasswordField
                    id="institution-password"
                    label={recovery || mode === 'setup' ? 'New password' : 'Password'}
                    required
                    autoComplete={
                      recovery || mode === 'setup' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    disabled={busy}
                    visible={visible}
                    onToggleVisible={() => setVisible(!visible)}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                )}
                {(recovery || mode === 'setup') && (
                  <PasswordField
                    id="institution-confirm"
                    label="Confirm password"
                    autoComplete="new-password"
                    required
                    value={confirmation}
                    disabled={busy}
                    visible={visible}
                    onChange={(e) => setConfirmation(e.target.value)}
                    hint="8+ chars with uppercase, lowercase, and a number."
                  />
                )}
                <PrimaryButton busy={busy} disabled={busy || (recovery && !user)}>
                  {copy.submit}
                </PrimaryButton>
                {!recovery && (
                  <AuthSecondaryActions
                    mode={mode}
                    invite={invite}
                    busy={busy}
                    onMode={changeMode}
                  />
                )}
              </form>
            )}
          </StepTransition>
        </SmoothHeight>
        {!invite && !recovery && (
          <p className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-600 dark:border-white/[0.08] dark:text-slate-300">
            New coaching centre?{' '}
            <Link
              to="/institution/apply"
              viewTransition
              onMouseEnter={() => preloadInstitutionEntryRoute('/institution/apply')}
              onFocus={() => preloadInstitutionEntryRoute('/institution/apply')}
              aria-label="Apply for institution access"
              className={TEXT_LINK}
            >
              Create an institution account
            </Link>
          </p>
        )}
      </EntryCard>
    </EntryShell>
  );
}
