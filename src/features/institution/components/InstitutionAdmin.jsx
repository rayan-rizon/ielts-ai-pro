import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, Search, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminButton, AdminPageHeader, NUM, PANEL } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';
import { institutionRequest } from '../services/institutions';
import { OperationDialog } from './OperationDialog';
import InstitutionWorkspace from './InstitutionWorkspace';
import InstitutionApplications from './InstitutionApplications';
import { AttentionQueue } from './admin/AttentionQueue';
import { BkashQueue } from './admin/BkashQueue';
import { InstitutionRows } from './admin/InstitutionRows';
import { PricingMatrix } from './admin/PricingMatrix';
import { InstitutionAdminSkeleton } from './InstitutionSkeletons';

const VIEWS = ['partners', 'requests', 'pricing'];

function shouldRedirectToRequests(selected, hasViewParam, pendingCount) {
  if (selected) return false;
  if (hasViewParam) return false;
  return Number(pendingCount) > 0;
}

function InstitutionAdminLoading({ error, onRetry }) {
  if (!error) return <InstitutionAdminSkeleton />;
  return (
    <div role="alert" className={cn(PANEL, 'space-y-3 p-6 text-center')}>
      <p className="text-sm font-bold text-foreground">Institutions could not load</p>
      <p className="text-xs text-muted-foreground">{error}</p>
      <Button variant="outline" size="sm" onClick={onRetry} className="text-xs">
        Try again
      </Button>
    </div>
  );
}

function ViewTab({ id, label, count, countLabel, active, onSelect }) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={() => onSelect(id)}
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
        active
          ? 'bg-white text-stone-900 shadow-2xs dark:bg-[#1f1e24] dark:text-white'
          : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
      )}
    >
      {label}
      {count !== null && count !== undefined && (
        <span aria-label={countLabel} className={cn(NUM, 'text-[10px] opacity-70')}>
          {count}
        </span>
      )}
    </button>
  );
}

function ViewTabs({ view, counts, onSelect }) {
  return (
    <nav
      aria-label="Institution administration"
      className="no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-stone-100 p-0.5 dark:bg-white/5"
    >
      <ViewTab
        id="partners"
        label="Institutions"
        count={counts.institutions}
        active={view === 'partners'}
        onSelect={onSelect}
      />
      <ViewTab
        id="requests"
        label="Requests"
        count={counts.requests}
        countLabel={`${counts.requests} pending requests`}
        active={view === 'requests'}
        onSelect={onSelect}
      />
      <ViewTab id="pricing" label="Pricing" active={view === 'pricing'} onSelect={onSelect} />
    </nav>
  );
}

function InstitutionSearch({ search, onSearchChange }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        className="h-8 bg-background/80 pl-8 pr-7 text-xs"
        aria-label="Search institutions"
        placeholder="Search institutions"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
      {search && (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-xs text-muted-foreground hover:text-foreground"
          onClick={() => onSearchChange('')}
        >
          ✕
        </button>
      )}
    </div>
  );
}

function matchesInstitutionSearch(institution, query) {
  if (institution.name.toLowerCase().includes(query)) return true;
  if (institution.owner_email.toLowerCase().includes(query)) return true;
  return Boolean(institution.currency && institution.currency.toLowerCase().includes(query));
}

function filterInstitutions(institutions, search) {
  if (!institutions) return [];
  const trimmed = search.trim().toLowerCase();
  if (!trimmed) return institutions;
  return institutions.filter((item) => matchesInstitutionSearch(item, trimmed));
}

function useInstitutionAdmin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [pendingCount, setPendingCount] = useState(null);
  const [requestsError, setRequestsError] = useState('');

  const loadRequests = useCallback(async () => {
    try {
      const result = await institutionRequest('applications_list', { status: 'pending' });
      setPendingCount(result.pending_count);
      setRequestsError('');
    } catch (e) {
      setRequestsError(e.message);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      setData(await institutionRequest('list'));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadRequests();
    const refresh = () => {
      if (document.visibilityState !== 'hidden') {
        loadRequests();
      }
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [loadRequests]);

  return {
    data,
    error,
    pendingCount,
    setPendingCount,
    requestsError,
    load,
    loadRequests,
  };
}

function useInstitutionMutations(data, load, setParams) {
  const [operation, setOperation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [resendingId, setResendingId] = useState(null);

  const resendOwner = async (institution) => {
    setResendingId(institution.id);
    try {
      const result = await institutionRequest('invite_owner', {
        institution_id: institution.id,
        email: institution.owner_email,
        reason: 'Owner invitation resent from the attention queue',
      });
      if (result?.delivery_error) toast.warning(result.delivery_error);
      else toast.success(`New 30-day invitation sent to ${institution.owner_email}`);
      await load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setResendingId(null);
    }
  };

  const submit = async (fields) => {
    setBusy(true);
    try {
      const result = await institutionRequest(operation.action, {
        ...fields,
        institution_id: null,
        id: operation.pricing?.id,
        enabled: fields.enabled === 'true',
      });
      setOperation(null);
      await load();
      if (operation.action === 'create') {
        setParams({ tab: 'institutions', institution: result.id });
      }
      toast.success('Saved');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return { operation, setOperation, busy, resendingId, resendOwner, submit };
}

function InstitutionSelectedView({ selected, onBack, onInstitutionChanged }) {
  return (
    <div className="space-y-4">
      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 text-xs font-semibold hover:border-[#5a63df]/40 hover:text-[#5a63df]"
        onClick={onBack}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to institutions
      </Button>
      <InstitutionWorkspace
        key={selected}
        institutionId={selected}
        admin
        onInstitutionChanged={onInstitutionChanged}
      />
    </div>
  );
}

function InstitutionRequestsErrorBanner({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" className={cn(PANEL, 'p-3 text-sm')}>
      Could not load institution requests: {error}{' '}
      <button type="button" className="underline" onClick={onRetry}>
        Retry requests
      </button>
    </div>
  );
}

function InstitutionViewContent({ view, data, search, filtered, admin }) {
  if (view === 'requests') {
    return (
      <InstitutionApplications
        onApproved={admin.load}
        onPendingCountChanged={admin.setPendingCount}
      />
    );
  }
  if (view === 'pricing') {
    return (
      <PricingMatrix
        rules={data.pricing}
        onAdd={() =>
          admin.setOperation({
            action: 'pricing',
            title: 'Add default or bulk pricing',
            kind: 'default',
          })
        }
        onEdit={(pricing) =>
          admin.setOperation({
            action: 'pricing',
            title: 'Edit global pricing',
            pricing,
            kind: pricing.kind,
          })
        }
      />
    );
  }
  return <InstitutionRows institutions={filtered} search={search} onSelect={admin.open} />;
}

function InstitutionAdminDashboard({ data, view, search, setSearch, filtered, admin }) {
  return (
    <div className="min-w-0 space-y-3.5">
      <AdminPageHeader
        title="Institutions"
        description="Schools and coaching centres that buy seats for their students."
        responsive="md"
      >
        <AdminButton
          variant="accent"
          onClick={() => admin.setOperation({ action: 'create', title: 'Create institution' })}
        >
          <Plus className="h-3.5 w-3.5" />
          Create institution
        </AdminButton>
      </AdminPageHeader>

      <AttentionQueue
        institutions={data.institutions}
        pendingCount={admin.pendingCount}
        resendingId={admin.resendingId}
        onReviewRequests={() => admin.selectView('requests')}
        onOpen={admin.open}
        onResend={admin.resendOwner}
      />

      <BkashQueue onChanged={admin.load} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <ViewTabs
          view={view}
          counts={{ institutions: data.institutions.length, requests: admin.pendingCount }}
          onSelect={admin.selectView}
        />
        {view === 'partners' && <InstitutionSearch search={search} onSearchChange={setSearch} />}
      </div>

      {view !== 'requests' && (
        <InstitutionRequestsErrorBanner error={admin.requestsError} onRetry={admin.loadRequests} />
      )}

      <InstitutionViewContent
        view={view}
        data={data}
        search={search}
        filtered={filtered}
        admin={admin}
      />

      <OperationDialog
        key={admin.operation?.title}
        operation={admin.operation}
        onClose={() => admin.setOperation(null)}
        onSubmit={admin.submit}
        busy={admin.busy}
      />
    </div>
  );
}

export function InstitutionAdmin() {
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();
  const selected = params.get('institution');
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : 'partners';

  const loader = useInstitutionAdmin();
  const mutations = useInstitutionMutations(loader.data, loader.load, setParams);

  useEffect(() => {
    if (shouldRedirectToRequests(selected, params.has('view'), loader.pendingCount)) {
      const next = new URLSearchParams(params);
      next.set('view', 'requests');
      setParams(next, { replace: true });
    }
  }, [selected, params, loader.pendingCount, setParams]);

  const filtered = useMemo(
    () => filterInstitutions(loader.data?.institutions, search),
    [loader.data?.institutions, search]
  );

  if (!loader.data) {
    return <InstitutionAdminLoading error={loader.error} onRetry={loader.load} />;
  }

  if (selected) {
    return (
      <InstitutionSelectedView
        selected={selected}
        onBack={() => setParams({ tab: 'institutions' })}
        onInstitutionChanged={loader.load}
      />
    );
  }

  const admin = {
    ...loader,
    ...mutations,
    open: (id) => setParams({ tab: 'institutions', institution: id }),
    selectView: (next) => setParams({ tab: 'institutions', view: next }),
  };
  return (
    <InstitutionAdminDashboard
      data={loader.data}
      view={view}
      search={search}
      setSearch={setSearch}
      filtered={filtered}
      admin={admin}
    />
  );
}

export default InstitutionAdmin;
