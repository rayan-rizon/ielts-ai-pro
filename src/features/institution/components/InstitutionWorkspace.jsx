import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, Copy } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { institutionRequest } from '../services/institutions';
import InstitutionHistory from './InstitutionHistory';
import PricingTable from './PricingTable';
import OperationDialog from './OperationDialog';
import OverviewTab from './tabs/OverviewTab';
import StudentsTab from './tabs/StudentsTab';
import SubscriptionTab from './tabs/SubscriptionTab';
import BillingTab from './tabs/BillingTab';
import SettingsTab from './tabs/SettingsTab';
import { TABS, ADMIN_TABS, isTaka } from './institutionUtils';
import { BkashPay } from './buy/BkashPay';
import { WorkspaceHeader, WorkspaceTabs } from './workspace/WorkspaceHeader';
import { OwnerJoinNotice } from './workspace/OwnerJoinNotice';
import { PausedNotice, PilotReviewNotice } from './workspace/PauseInstitution';
import { RenewalProgress, RenewingStudents } from './workspace/Renewal';
import { useLiveQuote } from '../services/useLiveQuote';
import { FadeSwap } from './motion/PanelMotion';
import { useRenewal } from './workspace/useRenewal';
import { InstitutionWorkspaceSkeleton } from './InstitutionSkeletons';

const ADMIN_ONLY_TABS = ADMIN_TABS.filter((t) => !TABS.includes(t));

// Re-export shared components for backwards compatibility
export { PricingTable } from './PricingTable';
export { InstitutionAdmin } from './InstitutionAdmin';
export { StatusBadge } from './StatusBadge';

function InviteResultBanner({ result, onDismiss }) {
  const handleCopy = async () => {
    await navigator.clipboard.writeText(result.url);
    toast.success('Link copied');
  };

  return (
    <Card className="p-4 space-y-3 border-[#5a63df]/30 bg-[#5a63df]/5 dark:border-[#8f97ff]/25 dark:bg-[#8f97ff]/[0.06]">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-[#5a63df] dark:text-[#afb5ff]" />
        <p className="text-xs font-bold text-foreground">
          {result.delivery_error || 'Invitation email sent. You can also share this direct link.'}
        </p>
      </div>
      <div className="flex gap-2">
        <Input aria-label="Invitation link" readOnly value={result.url} className="h-9 text-xs" />
        <Button
          variant="outline"
          size="sm"
          className="border-[#e4e2f0] text-xs hover:bg-[#f7f6fd] hover:border-[#5a63df]/40 hover:text-[#5a63df] dark:border-white/10 dark:hover:bg-white/5 dark:hover:text-white cursor-pointer"
          onClick={handleCopy}
        >
          <Copy className="mr-1.5 h-3.5 w-3.5" />
          Copy
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="border-[#e4e2f0] text-xs hover:bg-[#f7f6fd] hover:border-[#5a63df]/40 hover:text-[#5a63df] dark:border-white/10 dark:hover:bg-white/5 dark:hover:text-white cursor-pointer"
          onClick={onDismiss}
        >
          Dismiss
        </Button>
      </div>
    </Card>
  );
}

function isUsableSeat(s) {
  return !s.allocation_blocked && new Date(s.activation_deadline) > new Date();
}

function computeSeatCounts(seats) {
  const counts = { available: 0, invited: 0, waiting: 0, active: 0 };
  for (const s of seats) {
    if (s.status === 'waiting') {
      counts.waiting += 1;
    } else if (s.status === 'active') {
      counts.active += 1;
    } else if (s.status === 'available' && isUsableSeat(s)) {
      counts.available += 1;
    } else if (s.status === 'invited' && isUsableSeat(s)) {
      counts.invited += 1;
    }
  }
  return counts;
}

function filterStudentSeats(seats, search, filter) {
  const query = search.trim().toLowerCase();
  return seats.filter((s) => {
    if (!s.recipient_email) return false;
    if (filter !== 'all' && s.status !== filter) return false;
    if (!query) return true;
    const combined = `${s.recipient_email} ${s.recipient_name || ''}`.toLowerCase();
    return combined.includes(query);
  });
}

function filterAllocations(orders) {
  const now = new Date();
  return orders.filter(
    (o) => ['paid', 'complimentary'].includes(o.status) && new Date(o.activation_deadline) > now
  );
}

function buildOperationPayload(operation, fields, institutionId) {
  let payload = { ...fields };
  const { action, seat, pricing, order } = operation;
  if (action === 'pricing') {
    payload = {
      ...payload,
      id: pricing?.id,
      institution_id: ['default', 'bulk'].includes(fields.kind) ? null : institutionId,
      enabled: fields.enabled === 'true',
    };
  }
  if (action === 'reconcile_refund') {
    payload = {
      ...payload,
      order_id: order?.id,
      seat_ids: Array.isArray(fields.seat_ids)
        ? fields.seat_ids
        : fields.seat_ids
          ? [fields.seat_ids]
          : [],
    };
  }
  if (seat) {
    payload.seat_id = seat.id;
  }
  return payload;
}

function WorkspaceAdminPricingSection({ pricing, onOpenPricing }) {
  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <span className="h-4 w-1 rounded-full bg-primary dark:bg-[#8f97ff]" />
        <h2 className="text-base font-bold text-foreground">Institution pricing</h2>
      </div>
      <p className="text-xs text-muted-foreground">
        Custom packages take priority, followed by institution, bulk, and standard rates. Discounts
        do not stack.
      </p>
      <PricingTable
        rules={pricing}
        onEdit={(p) => onOpenPricing('pricing', 'Edit pricing', { pricing: p, kind: p.kind })}
      />
    </Card>
  );
}

function WorkspaceAdminTabContent({ tab, pricing, institutionId, seats, open }) {
  if (tab === 'pricing') {
    return <WorkspaceAdminPricingSection pricing={pricing} onOpenPricing={open} />;
  }
  if (tab === 'history') {
    return <InstitutionHistory key={institutionId} institutionId={institutionId} seats={seats} />;
  }
  return null;
}

function WorkspaceTabContent({
  tab,
  admin,
  data,
  seats,
  counts,
  allocations,
  studentSeats,
  orderId,
  setOrderId,
  open,
  act,
  busy,
  search,
  setSearch,
  filter,
  setFilter,
  csv,
  setCsv,
  importResults,
  setImportResults,
  importCsv,
  purchase,
  setPurchase,
  live,
  onCheckout,
  onBuySeats,
  inviteCall,
  checkoutSuccess,
  institutionId,
  onOverviewAction,
  renewal,
}) {
  if (admin) {
    const adminTab = WorkspaceAdminTabContent({
      tab,
      pricing: data.pricing,
      institutionId,
      seats,
      open,
    });
    if (adminTab) return adminTab;
  }

  if (tab === 'overview') {
    return (
      <OverviewTab
        institution={data.institution}
        seats={seats}
        orders={data.orders}
        counts={counts}
        admin={admin}
        onAction={onOverviewAction}
      />
    );
  }

  if (tab === 'students') {
    return (
      <StudentsTab
        institution={data.institution}
        seats={seats}
        allocations={allocations}
        studentSeats={studentSeats}
        orderId={orderId}
        setOrderId={setOrderId}
        open={open}
        act={act}
        busy={busy}
        usable={isUsableSeat}
        search={search}
        setSearch={setSearch}
        filter={filter}
        setFilter={setFilter}
        csv={csv}
        setCsv={setCsv}
        importResults={importResults}
        setImportResults={setImportResults}
        importCsv={importCsv}
        admin={admin}
        joinLinks={data.join_links}
        onBuySeats={onBuySeats}
        inviteCall={inviteCall}
      />
    );
  }

  if (tab === 'subscription') {
    return (
      <div className="space-y-3">
        <RenewingStudents seats={renewal.seats} onClear={renewal.clear} />
        <SubscriptionTab
          institution={data.institution}
          purchase={purchase}
          setPurchase={setPurchase}
          live={live}
          onCheckout={onCheckout}
          busy={busy}
        />
      </div>
    );
  }

  if (tab === 'billing') {
    return (
      <BillingTab
        orders={data.orders}
        seats={seats}
        admin={admin}
        open={open}
        busy={busy}
        checkoutSuccess={checkoutSuccess}
      />
    );
  }

  if (tab === 'settings') {
    return <SettingsTab institution={data.institution} act={act} busy={busy} />;
  }

  return null;
}

export default function InstitutionWorkspace({
  institutionId,
  admin = false,
  standalone = false,
  onInstitutionChanged,
}) {
  const [params, setParams] = useSearchParams();
  const sectionKey = admin ? 'section' : 'tab';
  const tabs = admin ? ADMIN_TABS : TABS;
  const tab = tabs.includes(params.get(sectionKey)) ? params.get(sectionKey) : 'overview';

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [operation, setOperation] = useState(null);
  const [inviteResult, setInviteResult] = useState(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [csv, setCsv] = useState(null);
  const [importResults, setImportResults] = useState([]);
  const [orderId, setOrderId] = useState('');

  const [inviteCall, setInviteCall] = useState(null);
  const [purchase, setPurchase] = useState({ tier: 'pro', months: 1, quantity: 10 });
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [bkashOpen, setBkashOpen] = useState(false);
  const [bkashSent, setBkashSent] = useState(false);
  const renewal = useRenewal({ data, params, setParams, setPurchase });
  const live = useLiveQuote({
    institutionId,
    purchase,
    enabled: Boolean(data) && tab === 'subscription' && data.institution.status === 'active',
  });

  const load = useCallback(async () => {
    try {
      setError('');
      setData(await institutionRequest('detail', { institution_id: institutionId }));
    } catch (e) {
      setError(e.message);
    }
  }, [institutionId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      setError('');
      const updated = await institutionRequest('detail', { institution_id: institutionId });
      setData(updated);
      toast.success('Institution details refreshed');
    } catch (e) {
      setError(e.message);
      toast.error(e.message || 'Failed to refresh institution details');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setData(null);
    setOrderId('');
    setInviteResult(null);
    load();
  }, [load]);

  useEffect(() => {
    setRequestId(crypto.randomUUID());
  }, [purchase, institutionId]);

  const act = async (action, fields = {}) => {
    setBusy(true);
    try {
      const result = await institutionRequest(action, { institution_id: institutionId, ...fields });
      if (result?.url && action.startsWith('invite')) setInviteResult(result);
      toast.success(
        result?.delivery_error ? 'Invitation created; email delivery needs attention' : 'Saved'
      );
      await load();
      onInstitutionChanged?.();
      return result;
    } catch (e) {
      toast.error(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const submit = async (fields) => {
    const payload = buildOperationPayload(operation, fields, institutionId);
    const result = await act(operation.action, payload);
    if (result) setOperation(null);
  };

  const open = (action, title, extra = {}) =>
    setOperation({ action, title, institution: data?.institution, ...extra });

  const purchaseRequest = {
    institution_id: institutionId,
    ...purchase,
    request_id: requestId,
    ...(renewal.ids.length ? { renew_seat_ids: renewal.ids } : {}),
  };

  const checkout = async () => {
    // Taka orders never go to Stripe: they are paid by bKash and checked by an admin.
    if (isTaka(data?.institution?.currency)) {
      setBkashOpen(true);
      return;
    }
    setBusy(true);
    try {
      const result = await institutionRequest('checkout', purchaseRequest);
      window.location.assign(result.url);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const finishRenewal = useCallback(
    async (renewalOrderId) => {
      try {
        const result = await institutionRequest('renew_assign', {
          institution_id: institutionId,
          order_id: renewalOrderId,
        });
        if (result?.assigned)
          toast.success(
            `${result.assigned} ${result.assigned === 1 ? 'student' : 'students'} renewed`
          );
        await load();
        return true;
      } catch {
        return false;
      }
    },
    [institutionId, load]
  );

  const importCsv = async (batchId = null) => {
    setBusy(true);
    const results = [];
    const rows = csv.filter((r) => !r.error);
    for (let start = 0; start < rows.length; start += 50) {
      const batch = rows.slice(start, start + 50);
      try {
        const result = await institutionRequest('import', {
          institution_id: institutionId,
          order_id: orderId,
          batch_id: batchId,
          rows: batch.map(({ email, name }) => ({ email, name })),
        });
        results.push(
          ...result.results.map((r) => ({ ...r, delivery_error: r.error || r.delivery_error }))
        );
      } catch (e) {
        results.push(...batch.map((r) => ({ ...r, delivery_error: e.message })));
      }
      setImportResults([...results]);
    }
    await load();
    setBusy(false);
  };

  if (!data) {
    if (!error) return <InstitutionWorkspaceSkeleton />;
    return (
      <Card className="space-y-3 p-6 text-center" role="alert">
        <p className="text-sm font-bold text-foreground">This institution could not load</p>
        <p className="text-xs text-muted-foreground">{error}</p>
        <Button variant="outline" size="sm" onClick={load}>
          Try again
        </Button>
      </Card>
    );
  }

  const i = data.institution;
  const selectTab = (selectedTab) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set(sectionKey, selectedTab);
      return next;
    });
  const overviewAction = (action) => {
    if (action === 'grant') open('grant', 'Grant free seats');
    else if (action === 'renew')
      setParams((previous) => {
        const next = new URLSearchParams(previous);
        next.set(sectionKey, 'subscription');
        next.set('renew', '1');
        return next;
      });
    else {
      selectTab(action);
      // "Invite students" opens the Add students panel, ready to type, even when already there.
      if (action === 'students') setInviteCall({ at: Date.now() });
    }
  };
  const seats = data.seats;
  const counts = computeSeatCounts(seats);
  const allocations = filterAllocations(data.orders);
  const studentSeats = filterStudentSeats(seats, search, filter);

  return (
    <div className="min-w-0 space-y-5">
      {error && (
        <Card
          className="p-4 flex items-center justify-between gap-3 text-xs text-destructive border-destructive/30"
          role="alert"
        >
          <span>Could not refresh: {error}</span>
          <Button variant="outline" size="sm" onClick={load}>
            Try again
          </Button>
        </Card>
      )}

      <WorkspaceHeader
        institution={i}
        admin={admin}
        refreshing={refreshing}
        busy={busy}
        onRefresh={handleRefresh}
        open={open}
        onAction={overviewAction}
        onStatusChange={(status) =>
          act('update', {
            status,
            reason:
              status === 'suspended'
                ? 'Institution paused by platform admin'
                : 'Institution resumed by platform admin',
          })
        }
      />

      {admin && (
        <OwnerJoinNotice
          institution={i}
          busy={busy}
          onResend={() => act('invite_owner', { email: i.owner_email })}
        />
      )}

      <PausedNotice status={i.status} admin={admin} />
      {!admin && <PilotReviewNotice review={i.pilot_review} />}
      <RenewalProgress orders={data.orders} onFinish={finishRenewal} />

      {inviteResult && (
        <InviteResultBanner result={inviteResult} onDismiss={() => setInviteResult(null)} />
      )}

      {!standalone && (
        <WorkspaceTabs
          tabs={tabs}
          adminTabs={ADMIN_ONLY_TABS}
          activeTab={tab}
          onTabSelect={selectTab}
        />
      )}

      <FadeSwap swapKey={tab}>
        <WorkspaceTabContent
          tab={tab}
          admin={admin}
          data={data}
          seats={seats}
          counts={counts}
          allocations={allocations}
          studentSeats={studentSeats}
          orderId={orderId}
          setOrderId={setOrderId}
          open={open}
          act={act}
          busy={busy}
          search={search}
          setSearch={setSearch}
          filter={filter}
          setFilter={setFilter}
          csv={csv}
          setCsv={setCsv}
          importResults={importResults}
          setImportResults={setImportResults}
          importCsv={importCsv}
          purchase={purchase}
          setPurchase={setPurchase}
          live={live}
          onCheckout={checkout}
          onBuySeats={() => selectTab('subscription')}
          checkoutSuccess={params.get('checkout') === 'success'}
          institutionId={institutionId}
          onOverviewAction={overviewAction}
          inviteCall={inviteCall}
          renewal={renewal}
        />
      </FadeSwap>

      <BkashPay
        open={bkashOpen}
        request={purchaseRequest}
        onSubmitted={() => {
          setBkashSent(true);
          load();
        }}
        onClose={() => {
          setBkashOpen(false);
          // A submitted order is closed for this request; the next purchase needs a new one.
          if (bkashSent) setRequestId(crypto.randomUUID());
          setBkashSent(false);
        }}
      />

      <OperationDialog
        key={operation?.title}
        operation={operation}
        onClose={() => setOperation(null)}
        onSubmit={(fields) =>
          submit({ ...fields, ...(operation?.action === 'invite' ? { order_id: orderId } : {}) })
        }
        busy={busy}
      />
    </div>
  );
}
