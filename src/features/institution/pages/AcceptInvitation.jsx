import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { institutionRequest } from '../services/institutions';
import { EntryCard, EntryShell } from '../components/entry/EntryShell';
import { Notice, PrimaryButton, TEXT_LINK, Waiting } from '../components/entry/AuthFields';

function AcceptCard({ error, busy, canRetry, onRetry }) {
  return (
    <EntryCard
      aria-labelledby="accept-heading"
      className="space-y-6 p-5 sm:p-7 lg:border-0 lg:bg-none lg:bg-transparent lg:p-0 dark:lg:bg-none"
    >
      <div className="space-y-2">
        <h1
          id="accept-heading"
          className="text-balance text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[32px] dark:text-slate-50"
        >
          {error ? 'Your invitation needs attention' : 'Joining your institution…'}
        </h1>
        <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          {error
            ? 'Nothing was changed. Fix the problem below, then try again.'
            : 'This takes a moment. Owners go to the institution panel; students see their access in their account.'}
        </p>
      </div>
      {error ? (
        <AcceptError error={error} busy={busy} canRetry={canRetry} onRetry={onRetry} />
      ) : (
        <Waiting label="Joining…" />
      )}
    </EntryCard>
  );
}

function AcceptError({ error, busy, canRetry, onRetry }) {
  return (
    <>
      <Notice tone="error">{error}</Notice>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <PrimaryButton
          type="button"
          busy={busy}
          busyLabel="Joining…"
          disabled={busy || !canRetry}
          onClick={onRetry}
          className="w-auto px-6"
        >
          Try again
        </PrimaryButton>
        <Link to="/institution" className={`${TEXT_LINK} text-sm`}>
          Go to the institution panel
        </Link>
      </div>
    </>
  );
}

export default function AcceptInvitation() {
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { refreshProfile } = useAuth();
  const started = useRef(false);

  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await institutionRequest('accept', { token: params.get('token') });
      await cache.invalidateQueries({ queryKey: ['user'] });
      await refreshProfile();
      navigate(
        result.kind === 'owner'
          ? `/institution?institution=${result.institution_id}`
          : '/settings?tab=subscription'
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Signing in from the invitation is the acceptance: no second click.
  useEffect(() => {
    if (started.current || !params.get('token')) return;
    started.current = true;
    accept();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <EntryShell journey="invite" current={error ? 0 : 1}>
      <AcceptCard
        error={error}
        busy={busy}
        canRetry={Boolean(params.get('token'))}
        onRetry={accept}
      />
    </EntryShell>
  );
}
