import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, CheckCircle2, Users } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { saveRequestedDestination } from '@/features/auth/utils/authDestination';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NUM } from '@/features/dashboard/components/primitives';
import { institutionRequest } from '../services/institutions';
import { normalizeJoinCode } from '../services/joinLinks';
import InstitutionPublicLayout from '../components/InstitutionPublicLayout';

function accessLabel(preview) {
  const plan = preview.tier === 'premium' ? 'Premium' : 'Pro';
  const length = preview.months
    ? `${preview.months} ${preview.months === 1 ? 'month' : 'months'}`
    : `${preview.access_days} days`;
  return `${plan} access for ${length}`;
}

function Notice({ tone, title, children }) {
  const Icon = tone === 'ok' ? CheckCircle2 : AlertCircle;
  const color =
    tone === 'ok'
      ? 'border-[rgb(var(--signal-ok)/0.3)] bg-[rgb(var(--signal-ok)/0.06)] text-[rgb(var(--signal-ok))]'
      : 'border-destructive/30 bg-destructive/10 text-destructive';
  return (
    <div
      role={tone === 'ok' ? 'status' : 'alert'}
      className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${color}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{title}</p>
        {children && <p className="mt-0.5 text-foreground/80">{children}</p>}
      </div>
    </div>
  );
}

function SignedOut({ onAuth }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Sign in, or create a free account, to join. You come back here afterwards.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onAuth('/signup')}>Create account</Button>
        <Button variant="outline" onClick={() => onAuth('/login')}>
          Sign in
        </Button>
      </div>
    </div>
  );
}

function CodeEntry({ onSubmit }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(normalizeJoinCode(value));
      }}
    >
      <label className="min-w-0 flex-1 text-xs font-semibold">
        Join code
        <Input
          className="mt-1.5 h-9 font-mono uppercase tracking-widest"
          aria-label="Join code"
          value={value}
          maxLength={9}
          onChange={(e) => setValue(e.target.value)}
          placeholder="ABCD2345"
        />
      </label>
      <Button className="h-9" disabled={normalizeJoinCode(value).length !== 8}>
        Continue
      </Button>
    </form>
  );
}

function JoinResult({ result }) {
  if (result.already_joined) {
    return (
      <Notice tone="ok" title={`You already joined ${result.name}`}>
        Your access is linked to your account.
      </Notice>
    );
  }
  return (
    <Notice tone="ok" title={`You joined ${result.name}`}>
      {result.status === 'active'
        ? 'Your access is active now.'
        : 'Your access starts when your current paid plan ends.'}
    </Notice>
  );
}

function JoinPreview({ preview, busy, onJoin }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#e4e2f0] p-4 dark:border-white/10">
        <p className="text-base font-bold text-foreground">{preview.name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{accessLabel(preview)}</p>
        {!preview.unavailable && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            <span className={NUM}>{preview.places_left}</span> places left
          </p>
        )}
      </div>
      {preview.unavailable ? (
        <Notice tone="fault" title="You cannot join with this link">
          {preview.unavailable}. Ask your institution for a new link.
        </Notice>
      ) : (
        <div className="space-y-2">
          <Button disabled={busy} onClick={onJoin}>
            {busy ? 'Joining…' : `Join ${preview.name}`}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
          <p className="text-[11px] text-muted-foreground">
            Your institution will see your scores and how much you practise.
          </p>
        </div>
      )}
    </div>
  );
}

// Mounted only for a signed-in student with a complete code.
function useJoinPreview(code) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    institutionRequest('join_preview', { code })
      .then((data) => !cancelled && setPreview(data))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [code]);
  return { preview, error, setError };
}

function JoinedState({ result }) {
  return (
    <div className="space-y-4">
      <JoinResult result={result} />
      <Button asChild>
        <Link to="/dashboard">Open your dashboard</Link>
      </Button>
    </div>
  );
}

function SignedInJoin({ code }) {
  const cache = useQueryClient();
  const { refreshProfile } = useAuth();
  const { preview, error, setError } = useJoinPreview(code);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const join = async () => {
    setBusy(true);
    setError('');
    try {
      const joined = await institutionRequest('join', { code });
      await cache.invalidateQueries({ queryKey: ['user'] });
      await refreshProfile();
      setResult(joined);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (result) return <JoinedState result={result} />;
  if (preview?.already_joined) return <JoinedState result={preview} />;
  return (
    <div className="space-y-4">
      {error && (
        <Notice tone="fault" title="Unable to join">
          {error}
        </Notice>
      )}
      {preview && <JoinPreview preview={preview} busy={busy} onJoin={join} />}
      {!preview && !error && <p className="text-xs text-muted-foreground">Checking the link…</p>}
    </div>
  );
}

function JoinBody({ code, user, loading, onAuth, onCode }) {
  if (loading) return <p className="text-xs text-muted-foreground">Loading…</p>;
  if (code.length !== 8) return <CodeEntry onSubmit={onCode} />;
  if (!user) return <SignedOut onAuth={onAuth} />;
  return <SignedInJoin key={code} code={code} />;
}

export default function JoinInstitution() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const code = normalizeJoinCode(params.get('code'));

  const goToAuth = (path) => {
    saveRequestedDestination(`${location.pathname}${location.search}`, { crossTab: true });
    navigate(path, { state: { from: location } });
  };

  return (
    <InstitutionPublicLayout>
      <Card className="mx-auto my-10 max-w-lg space-y-6 p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-[#8f97ff]/18 dark:text-[#afb5ff]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-extrabold tracking-tight text-foreground">
              Join your institution
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Your institution shared this link to give you IELTS practice access. If you already
              pay for a plan, the institution access starts after it ends.
            </p>
          </div>
        </div>
        <JoinBody
          code={code}
          user={user}
          loading={loading}
          onAuth={goToAuth}
          onCode={(value) => setParams({ code: value })}
        />
      </Card>
    </InstitutionPublicLayout>
  );
}
