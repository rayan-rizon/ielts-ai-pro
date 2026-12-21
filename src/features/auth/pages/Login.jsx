import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { createPageUrl } from '@/utils';
import { Logo } from '@/components/shared/Logo';

import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { useTheme } from '@/components/theme-provider';
import { LondonSkyline } from '../components/LondonSkyline';
import './login.css';
import { supabase } from '@/lib/supabase';
import {
  validateField,
  emailSchema,
  usernameSchema,
  getPasswordStrength,
  signUpSchema,
} from '@/lib/validations';
import { cn } from '@/lib/cn';
import { User } from '@/features/auth/services/User';
import DocumentHead from '@/components/shared/DocumentHead';
import { AuthLeftPanel } from '@/features/auth/components/AuthLeftPanel';
import { VerificationView } from '@/features/auth/components/VerificationView';
import { trackAppEvent } from '@/lib/tracking';
import { captureGoogleAuthStart } from '@/lib/posthog';
import { clearAdminAccess } from '@/features/auth/utils/adminAccess';
import { AuthErrorNotice } from '@/features/auth/components/AuthErrorNotice';
import {
  OUTAGE_COPY,
  SERVICE_ERROR,
  trackServiceError,
  getServiceOutageState,
  subscribeToServiceOutage,
} from '@/lib/serviceOutage';
import {
  getAuthRateLimitWaitSeconds,
  isAuthRateLimitError,
} from '@/features/auth/utils/authRateLimit';
import {
  clearRequestedDestination,
  getRequestedDestination,
  saveRequestedDestination,
} from '@/features/auth/utils/authDestination';

const GOOGLE_AUTH_MODE_KEY = 'google_oauth_mode';

function takeGoogleAuthMode() {
  const mode = sessionStorage.getItem(GOOGLE_AUTH_MODE_KEY);
  sessionStorage.removeItem(GOOGLE_AUTH_MODE_KEY);
  return mode === 'signup' || mode === 'signin' ? mode : 'unknown';
}

function trackGoogleAuthFailure(authMode, stage) {
  trackAppEvent('auth_failed', {
    method: 'google',
    auth_mode: authMode,
    auth_stage: stage,
    path: '/login',
  });
}

function AuthNavigation() {
  const { setTheme } = useTheme();
  return (
    <header className="auth-navigation">
      <Link to={createPageUrl('Index')} className="auth-home">
        <ArrowLeft size={18} />
        Back home
      </Link>
      <button
        type="button"
        aria-label="Toggle color theme"
        onClick={() =>
          setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
        }
      >
        <Moon className="dark:hidden" size={19} />
        <Sun className="hidden dark:block" size={19} />
      </button>
    </header>
  );
}

function IdentityField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  className,
  tabIndex,
  disabled,
}) {
  return (
    <div className={cn('auth-field', className)}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={id === 'email' ? 'email' : 'text'}
        autoComplete={id}
        placeholder={id === 'email' ? 'you@example.com' : 'Choose a username'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => onBlur(id)}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : undefined}
        tabIndex={tabIndex}
        disabled={disabled}
      />
      {error && (
        <p id={id + '-error'} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function GoogleButton({ onClick, disabled }) {
  return (
    <button type="button" className="auth-google" onClick={onClick} disabled={disabled}>
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />

        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />

        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />

        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      Continue with Google
    </button>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, loading, signIn, signUp, authCheckComplete } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  // Track if we are in the middle of a Google OAuth flow to prevent flickering
  const [isOAuthProcessing, setIsOAuthProcessing] = useState(
    window.location.hash.includes('id_token=')
  );
  const [isLoading, setIsLoading] = useState(false);
  const emailAuthInFlight = useRef(false);
  const [error, setError] = useState('');
  // Set only when the failure is ours (network, 5xx, timeout). Keeps an
  // infrastructure outage from being presented as a bad password.
  const [isOutage, setIsOutage] = useState(
    () =>
      (Boolean(import.meta.env?.DEV) && searchParams.get('outage') === '1') ||
      getServiceOutageState().since !== null
  );

  useEffect(() => {
    return subscribeToServiceOutage((state) => {
      setIsOutage(state.since !== null);
    });
  }, []);

  useEffect(() => {
    if (import.meta.env?.DEV) {
      window.__triggerOutage = () => setIsOutage(true);
      window.__clearOutage = () => setIsOutage(false);
    }
  }, []);
  const [info, setInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [authMode, setAuthMode] = useState(location.pathname === '/signup' ? 'signup' : 'signin'); // 'signin' or 'signup'
  const [modeDirection, setModeDirection] = useState(null); // null on initial load, 'next' | 'prev' after switch
  const [isResending, setIsResending] = useState(false);
  const [showVerification, setShowVerification] = useState(false);

  const [lockoutTime, setLockoutTime] = useState(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});

  useEffect(() => {
    // The standard learner login must never inherit elevated UI intent from
    // an earlier admin flow in the same browser tab.
    clearAdminAccess();
  }, []);

  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (refCode) {
      localStorage.setItem('referral_code', refCode);
      // Clear ref from URL to avoid confusion while staying on current path
      window.history.replaceState({}, '', location.pathname);
    }

    // Check if we just returned from Google OAuth redirect with fragments
    const hash = window.location.hash;
    if (hash && hash.includes('id_token=')) {
      setIsLoading(true);
      const params = new URLSearchParams(hash.substring(1));
      const idToken = params.get('id_token');
      const googleAuthMode = takeGoogleAuthMode();

      // Clean up the URL hash to avoid token leaking
      window.history.replaceState(null, null, window.location.pathname + window.location.search);

      if (idToken) {
        const nonce = sessionStorage.getItem('google_oauth_nonce');
        sessionStorage.removeItem('google_oauth_nonce');

        const trackGoogleSignup = () => {
          if (googleAuthMode === 'signup') {
            trackAppEvent('signup_google_authenticated', { method: 'google', path: '/login' });
          }
        };

        User.signInWithGoogle(idToken, nonce, trackGoogleSignup)
          .then(() => {
            const dest = getRequestedDestination(null, '/dashboard');
            clearRequestedDestination();
            navigate(dest, { replace: true });
          })
          .catch((err) => {
            const kind = trackServiceError(err, 'login.google');
            trackGoogleAuthFailure(googleAuthMode, 'google_exchange');
            const outage = kind === SERVICE_ERROR.OUTAGE;
            setIsOutage(outage);
            setError(outage ? OUTAGE_COPY.body : err.message || 'Google sign in failed');
            setIsOAuthProcessing(false);
            setIsLoading(false);
          });
      } else {
        setIsOAuthProcessing(false);
        setIsLoading(false);
      }
    } else if (hash && hash.includes('error=')) {
      const params = new URLSearchParams(hash.substring(1));
      const errorMsg = params.get('error');
      setError(`Google sign in error: ${errorMsg}`);
      setIsOAuthProcessing(false);
      window.history.replaceState(null, null, window.location.pathname + window.location.search);
      sessionStorage.removeItem('google_oauth_nonce');
      trackGoogleAuthFailure(takeGoogleAuthMode(), 'google_provider');
    }
  }, [searchParams, location.pathname, navigate]);
  useEffect(() => {
    let interval;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendTimer]);

  const validateOnChange = (field, value) => {
    let result = { valid: true, error: null };
    if (field === 'email')
      result = validateField(authMode === 'signup' ? signUpSchema.shape.email : emailSchema, value);
    else if (field === 'username' && authMode === 'signup')
      result = validateField(usernameSchema, value);
    setFieldErrors((prev) => ({ ...prev, [field]: result.error }));
  };

  const handleBlur = (field) => {
    const value = field === 'email' ? email : field === 'username' ? username : '';
    // Only mark as touched if the field has some content.
    // This prevents "Required" errors from popping up just because a user clicked in and out.
    if (value.trim() !== '') {
      setTouched((prev) => ({ ...prev, [field]: true }));
      validateOnChange(field, value);
    }
  };

  const passwordStrength = authMode === 'signup' ? getPasswordStrength(password) : null;

  useEffect(() => {
    if (user && authCheckComplete) {
      const destination = getRequestedDestination(location);
      clearRequestedDestination();
      navigate(destination, { replace: true });
    }
  }, [user, authCheckComplete, location, navigate]);

  useEffect(() => {
    setAuthMode(location.pathname === '/signup' ? 'signup' : 'signin');
  }, [location.pathname]);

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    if (emailAuthInFlight.current) return;
    if (lockoutTime && Date.now() < lockoutTime) {
      const remaining = Math.ceil((lockoutTime - Date.now()) / 1000);
      setError(`Too many failed attempts. Please wait ${remaining} seconds.`);
      return;
    }
    setTouched({ email: true, password: true, username: true });
    setError('');
    setIsOutage(false);
    setInfo('');

    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    if (authMode === 'signup') {
      if (!username.trim()) {
        setError('Please enter a username.');
        return;
      }

      const passwordValidation = validateField(signUpSchema.shape.password, password);
      if (!passwordValidation.valid) {
        setError(passwordValidation.error);
        return;
      }
    }

    emailAuthInFlight.current = true;
    setIsLoading(true);
    try {
      if (authMode === 'signin') {
        clearAdminAccess();
        const data = await signIn(email, password);
        if (data) {
          trackAppEvent('signin_success', {
            method: 'email',
            path: location.pathname,
          });

          const destination = getRequestedDestination(location);

          clearRequestedDestination();
          navigate(destination, { replace: true });
          return;
        }
        setError('Authentication failed. Please verify your email and password.');
      } else {
        const requestedDestination = getRequestedDestination(location);
        saveRequestedDestination(requestedDestination);
        const referralCode = localStorage.getItem('referral_code');
        trackAppEvent('signup_started', { method: 'email', path: location.pathname });
        const data = await signUp(email, password, username, referralCode);
        if (data?.session) {
          // The registration itself is reported from User.me(), at the single
          // point a new profile row is created, so that Google OAuth signups
          // are counted too. Firing it here as well would double-count.
          clearRequestedDestination();
          navigate(requestedDestination, { replace: true });
        } else {
          trackAppEvent('signup_verification_sent', {
            method: 'email',
            path: location.pathname,
            has_referral: Boolean(referralCode),
          });

          setInfo('Verify your email with the link we just sent to your inbox.');
          setShowVerification(true);
        }
      }
    } catch (err) {
      console.error('Authentication failed:', err);
      const msg = (err?.message || 'Authentication failed. Please try again.').toLowerCase();
      // Classify BEFORE the message checks: a Supabase outage must never fall
      // through to a credential-shaped message. Reporting it here also raises
      // the app-wide outage banner for anyone already signed in.
      const kind = trackServiceError(err, 'login.email');
      setIsOutage(kind === SERVICE_ERROR.OUTAGE);
      if (kind === SERVICE_ERROR.OUTAGE) {
        setLockoutTime(null);
        setError(OUTAGE_COPY.body);
      } else if (kind === SERVICE_ERROR.OFFLINE) {
        setLockoutTime(null);
        setError('You appear to be offline. Check your connection and try again.');
      } else if (isAuthRateLimitError(err)) {
        const waitSeconds = getAuthRateLimitWaitSeconds(err);
        setLockoutTime(Date.now() + waitSeconds * 1000);
        setError(`Too many requests. Please wait ${waitSeconds} seconds before trying again.`);
      } else if (msg.includes('email not confirmed')) {
        setLockoutTime(null);
        setError('Please confirm your email. Check your inbox or spam folder.');
      } else if (msg.includes('invalid login credentials')) {
        setLockoutTime(null);
        setError('Invalid email or password. Please try again.');
      } else {
        setLockoutTime(null);
        setError(err.message || 'Error occurred. Please try again.');
      }

      trackAppEvent('auth_failed', {
        method: 'email',
        auth_mode: authMode,
        auth_stage: 'email_submit',
        path: location.pathname,
      });
    } finally {
      setIsLoading(false);
      emailAuthInFlight.current = false;
    }
  };

  const handleGoogleAuth = async () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setError('Google Client ID is missing or misconfigured in environment variables.');
      return;
    }

    // Setup for manual redirect flow to avoid popup and force English
    const redirectUri = `${window.location.origin}/login`;

    // Generate a simple nonce
    const rawNonce = Math.random().toString(36).substring(2) + Date.now().toString(36);

    // Hash the nonce (SHA-256) as expected by Supabase for ID tokens
    const encoder = new TextEncoder();
    const data = encoder.encode(rawNonce);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashedNonce = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

    // Save RAW nonce to session storage (Supabase needs to verify against this)
    sessionStorage.setItem('google_oauth_nonce', rawNonce);
    sessionStorage.setItem(GOOGLE_AUTH_MODE_KEY, authMode);

    // Save destination so we can redirect appropriately after login
    const destination = getRequestedDestination(location);
    saveRequestedDestination(destination);

    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.append('client_id', clientId);
    url.searchParams.append('redirect_uri', redirectUri);
    url.searchParams.append('response_type', 'id_token');
    // Request OpenID scopes required by Supabase auth mapping
    url.searchParams.append('scope', 'email profile openid');
    url.searchParams.append('nonce', hashedNonce); // Send fully hashed nonce to Google
    url.searchParams.append('hl', 'en'); // Force English language rendering
    url.searchParams.append('prompt', 'select_account');

    await captureGoogleAuthStart(authMode, location.pathname);

    // Redirect current tab to Google Consent UI directly
    window.location.href = url.toString();
  };

  // Manual retry from the outage notice. One deliberate attempt per click —
  // an auto-retry loop from every browser only slows the backend's recovery.
  const handleOutageRetry = () => {
    if (isLoading || emailAuthInFlight.current) return;
    handleEmailAuth({ preventDefault: () => {} });
  };

  const toggleAuthMode = () => {
    const nextMode = authMode === 'signin' ? 'signup' : 'signin';
    setModeDirection(nextMode === 'signup' ? 'next' : 'prev');
    setAuthMode(nextMode);
    setError('');
    setIsOutage(false);
    setInfo('');
    setShowVerification(false);
    setUsername('');
    setFieldErrors({});
    setTouched({});
  };

  const handleResendConfirmation = async () => {
    setIsResending(true);
    setError('');
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (resendError) throw resendError;
      setInfo('Confirmation email resent. Please check your inbox.');
      setResendTimer(60);
    } catch (e) {
      setError(e.message || 'Failed to resend email.');
    } finally {
      setIsResending(false);
    }
  };

  // Full-page loader during:
  // 1. Google OAuth callback processing
  // 2. Initial Supabase session check (loading = true, guaranteed to resolve via finally)
  // 3. User is already authenticated and pending redirect
  //
  // We use `loading` (not `!authCheckComplete`) as the primary gate because
  // `loading` is always set to false in getUser()'s finally block, whereas
  // `authCheckComplete` can remain false if getSession() returns an error.
  if (isOAuthProcessing || loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f8fb] dark:bg-[#070913]">
        <Loader2 className="h-9 w-9 animate-spin text-slate-400" />
      </div>
    );
  }

  const isSignupMode = authMode === 'signup';

  return (
    <>
      <DocumentHead
        title={isSignupMode ? 'Sign Up' : 'Login'}
        description={
          isSignupMode
            ? 'Create your IELTS Ai Pro account to access AI-powered IELTS practice, writing and speaking feedback, and progress analytics.'
            : 'Sign in to your IELTS Ai Pro account to continue your personalized IELTS practice and band score improvement plan.'
        }
        canonicalUrl={
          isSignupMode ? 'https://www.ieltsai.pro/signup' : 'https://www.ieltsai.pro/login'
        }
        noIndex={true}
        noFollow={true}
      />

      <MotionConfig reducedMotion="user">
        <main className="auth-screen">
          <AuthNavigation />
          <AuthLeftPanel />
          <section className="auth-pane">
            <LondonSkyline />
            <div className="auth-content">
              <Logo animated={false} />
              {showVerification ? (
                <div className="auth-panel-reveal">
                  <AuthErrorNotice message={error} isOutage={isOutage} />
                  <VerificationView
                    email={email}
                    onResend={handleResendConfirmation}
                    onEdit={() => {
                      setShowVerification(false);
                      setInfo('');
                      setError('');
                    }}
                    onBackToSignIn={toggleAuthMode}
                    isResending={isResending}
                    info={info}
                    resendTimer={resendTimer}
                  />
                </div>
              ) : (
                <>
                  <h1
                    key={`title-${authMode}`}
                    className="auth-copy-swap"
                    data-anim={modeDirection || undefined}
                  >
                    {isSignupMode ? 'Create your account' : 'Welcome back'}
                  </h1>
                  <p
                    key={`caption-${authMode}`}
                    className="auth-caption auth-copy-swap"
                    data-anim={modeDirection || undefined}
                  >
                    {isSignupMode
                      ? 'Keep your practice and feedback in one place.'
                      : 'Sign in to continue your IELTS practice.'}
                  </p>
                  <GoogleButton onClick={handleGoogleAuth} disabled={isLoading} />
                  <div className="auth-divider">or continue with email</div>
                  <form onSubmit={handleEmailAuth}>
                    <div className="auth-form-error-wrap">
                      <AuthErrorNotice
                        message={error}
                        isOutage={isOutage}
                        onRetry={isOutage ? handleOutageRetry : undefined}
                        retrying={isLoading}
                      />
                    </div>
                    <div
                      className="auth-collapsible"
                      data-open={isSignupMode ? 'true' : 'false'}
                      aria-hidden={!isSignupMode}
                    >
                      <div className="auth-collapsible-inner">
                        <div className="auth-collapsible-field-pad">
                          <IdentityField
                            id="username"
                            label="Username"
                            value={username}
                            onChange={(value) => {
                              setUsername(value);
                              if (touched.username) validateOnChange('username', value);
                            }}
                            onBlur={handleBlur}
                            error={isSignupMode && touched.username && fieldErrors.username}
                            tabIndex={isSignupMode ? undefined : -1}
                            disabled={!isSignupMode}
                          />
                        </div>
                      </div>
                    </div>
                    <IdentityField
                      id="email"
                      label="Email address"
                      className="auth-field-spaced"
                      value={email}
                      onChange={(value) => {
                        setEmail(value);
                        if (touched.email) validateOnChange('email', value);
                      }}
                      onBlur={handleBlur}
                      error={touched.email && fieldErrors.email}
                    />
                    <div className="auth-field">
                      <div className="flex justify-between items-center">
                        <label htmlFor="password">Password</label>
                        <Link
                          to={createPageUrl('ForgotPassword')}
                          className="auth-forgot-link"
                          data-hidden={isSignupMode ? 'true' : 'false'}
                          aria-hidden={isSignupMode}
                          tabIndex={isSignupMode ? -1 : undefined}
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <div className="relative">
                        <input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={isSignupMode ? 'new-password' : 'current-password'}
                          placeholder={isSignupMode ? 'Create a password' : 'Enter your password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          className="auth-eye"
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                        </button>
                      </div>
                    </div>
                    <div
                      className="auth-collapsible"
                      data-open={isSignupMode && password ? 'true' : 'false'}
                      aria-hidden={!(isSignupMode && password)}
                    >
                      <div className="auth-collapsible-inner">
                        <div className="auth-collapsible-strength-pad space-y-2">
                          <div className="flex h-1 gap-1.5">
                            {[0, 1, 2, 3, 4].map((i) => (
                              <div
                                key={i}
                                className={cn(
                                  'h-full flex-1 rounded-full transition-colors duration-200',
                                  passwordStrength && i <= passwordStrength.score
                                    ? passwordStrength.color
                                    : 'bg-[#f4f3fb] dark:bg-white/[0.07]'
                                )}
                              />
                            ))}
                          </div>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                            {passwordStrength && <span>Strength: {passwordStrength.label}</span>}
                            <span>8+ characters</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button className="auth-submit" type="submit" disabled={isLoading}>
                      {isLoading ? (
                        <>
                          <Loader2 className="animate-spin" size={18} /> Processing...
                        </>
                      ) : (
                        <>
                          <span
                            key={`submit-${authMode}`}
                            className="auth-label-swap"
                            data-anim={modeDirection || undefined}
                          >
                            {isSignupMode ? 'Create account' : 'Sign in'}
                          </span>
                          <ArrowRight size={19} />
                        </>
                      )}
                    </button>
                  </form>
                  <p className="auth-switch">
                    <span
                      key={`switch-prompt-${authMode}`}
                      className="auth-label-swap"
                      data-anim={modeDirection || undefined}
                    >
                      {isSignupMode ? 'Already have an account?' : 'New to IELTS AI Pro?'}
                    </span>{' '}
                    <button type="button" disabled={isLoading} onClick={toggleAuthMode}>
                      <span
                        key={`switch-cta-${authMode}`}
                        className="auth-label-swap"
                        data-anim={modeDirection || undefined}
                      >
                        {isSignupMode ? 'Sign in' : 'Sign up'}
                      </span>
                    </button>
                  </p>
                </>
              )}
            </div>
          </section>
        </main>
      </MotionConfig>
    </>
  );
}
