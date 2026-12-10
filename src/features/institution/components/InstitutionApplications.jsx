import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, Search, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  PANEL,
  TILE,
  MUTED,
  MICRO,
  NUM,
  Pill,
  Empty,
} from '@/features/dashboard/components/primitives';
import { Input } from '@/components/ui/input';
import { NativeSelect } from './NativeSelect';
import { institutionRequest } from '../services/institutions';
import { historyDate } from '../services/history';
const INPUT =
  'w-full rounded-lg border border-[#e4e2f0] bg-white px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground transition-all hover:border-[#5a63df]/40 focus-visible:border-[#5a63df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/20 dark:border-white/10 dark:bg-[#141319] dark:text-slate-100 dark:placeholder:text-stone-500 shadow-2xs';
const BUTTON =
  'inline-flex h-9 items-center justify-center rounded-lg bg-[#5a63df] px-3.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#4d55c7] active:scale-[0.98] disabled:opacity-50 cursor-pointer';
const SECONDARY =
  'inline-flex h-9 items-center justify-center rounded-lg border border-[#e4e2f0] bg-white px-3.5 text-xs font-semibold text-foreground transition-all hover:bg-[#f7f6fd] hover:border-[#5a63df]/40 hover:text-[#5a63df] dark:border-white/10 dark:bg-[#141319] dark:hover:bg-white/5 dark:hover:text-white disabled:opacity-50 cursor-pointer shadow-2xs';
function shouldSkipAutoRefresh(isReviewing, isSaving) {
  if (document.visibilityState === 'hidden') return true;
  if (isReviewing) return true;
  return Boolean(isSaving);
}

function ApplicationFilters({
  status,
  onStatusChange,
  search,
  onSearchChange,
  onSearchSubmit,
  onRefresh,
  busy,
  saving,
  hasReview,
}) {
  return (
    <div className={`${PANEL} flex flex-col sm:flex-row sm:items-end gap-3 p-3.5`}>
      <label className="block w-full sm:w-44 text-xs font-semibold">
        <span className={`${MICRO} ${MUTED} block mb-1`}>Status</span>
        <NativeSelect
          aria-label="Status"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="h-9 text-xs"
        >
          {[
            ['pending', 'Pending'],
            ['approved', 'Approved'],
            ['declined', 'Declined'],
            ['all', 'All requests'],
          ].map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>
      <form className="flex min-w-0 flex-1 items-end gap-2" onSubmit={onSearchSubmit}>
        <label className="min-w-0 flex-1 text-xs font-semibold">
          <span className={`${MICRO} ${MUTED} block mb-1`}>Search requests</span>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              className="h-9 pl-8 text-xs rounded-lg border border-[#e4e2f0] dark:border-white/10"
              placeholder="Institution, contact person, or email"
              maxLength={160}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
        </label>
        <button className={BUTTON} aria-label="Search institution requests">
          <Search className="mr-1.5 h-3.5 w-3.5" />
          Search
        </button>
      </form>
      <button
        type="button"
        className={SECONDARY}
        disabled={busy || saving || hasReview}
        onClick={onRefresh}
      >
        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
        Refresh requests
      </button>
    </div>
  );
}

function ApplicationResultBanner({ result, onDismiss }) {
  if (!result) return null;
  const isApproved = result.application.status === 'approved';
  return (
    <div role="status" className={`${PANEL} space-y-3 p-4`}>
      <p className="text-sm font-bold">
        {isApproved ? 'Institution approved' : 'Request declined'}
      </p>
      {isApproved && (
        <>
          <p className={`${MUTED} text-xs`}>
            {result.delivery_error ||
              (result.already_reviewed
                ? 'This request was already approved. Open the institution to manage or resend the owner invitation.'
                : result.self_serve
                  ? `${result.pilot_seats} free Pro pilot ${result.pilot_seats === 1 ? 'seat is' : 'seats are'} in their panel, and the owner has been emailed.`
                  : `The owner invitation has been sent and lasts 30 days. ${
                      result.pilot_seats > 0
                        ? `${result.pilot_seats} free Pro pilot seats are ready for them. `
                        : ''
                    }Access starts after they accept it.`)}
          </p>
          <Link
            className="inline-flex items-center gap-2 text-xs font-bold text-[#5a63df] dark:text-[#bfc3ff]"
            to={`/admin/panel?tab=institutions&institution=${result.application.institution_id}`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open institution
          </Link>
          {result.url && (
            <div className="flex gap-2">
              <input
                className={INPUT}
                aria-label="Approved owner invitation link"
                value={result.url}
                readOnly
              />
              <button
                className={SECONDARY}
                aria-label="Copy owner invitation link"
                onClick={() => navigator.clipboard.writeText(result.url)}
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
      {!isApproved && (
        <p className={`${MUTED} text-xs`}>
          The decision and review reason are recorded. No institution or owner access was created.
        </p>
      )}
      <button className={SECONDARY} onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}

// Same default as the database: 10% of the request, at least 1 and at most 5.
const pilotSeats = (expected) => Math.min(5, Math.max(1, Math.floor((Number(expected) || 0) / 10)));

// Requests from Bangladesh are billed in taka by default.
const defaultCurrency = (country) =>
  /^(bangladesh|bd)$/i.test(String(country || '').trim()) ? 'BDT' : 'USD';

function Fact({ label, children, mono }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd
        className={`mt-0.5 truncate text-[13px] font-semibold text-foreground ${mono ? NUM : ''}`}
      >
        {children}
      </dd>
    </div>
  );
}

function ApplicationActions({ a, isPending, saving, onStartReview }) {
  if (isPending)
    return (
      <>
        <button className={BUTTON} disabled={saving} onClick={() => onStartReview(a, true)}>
          {a.self_serve ? 'Approve pilot seats' : 'Approve & invite owner'}
        </button>
        <button className={SECONDARY} disabled={saving} onClick={() => onStartReview(a, false)}>
          Decline
        </button>
      </>
    );
  if (!a.institution_id) return null;
  return (
    <Link
      className={SECONDARY}
      to={`/admin/panel?tab=institutions&institution=${a.institution_id}`}
    >
      Manage institution
    </Link>
  );
}

function ApplicationItem({ a, saving, onStartReview }) {
  const isPending = a.status === 'pending';
  const tone = a.status === 'approved' ? 'ok' : isPending ? 'warn' : 'neutral';
  const initials = (a.institution_name || '?').trim().slice(0, 2).toUpperCase();
  return (
    <li className={`${PANEL} min-w-0 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-start gap-3.5">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5a63df]/10 text-sm font-extrabold text-[#4d56cf] dark:bg-[#8f97ff]/15 dark:text-[#c3c7ff]"
        >
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words text-[15px] font-extrabold text-foreground">
              {a.institution_name}
            </h3>
            <Pill tone={tone}>{a.status}</Pill>
          </div>
          <p className={`${MUTED} mt-0.5 break-words text-xs`}>
            {a.contact_name} <span aria-hidden="true">·</span> {a.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ApplicationActions
            a={a}
            isPending={isPending}
            saving={saving}
            onStartReview={onStartReview}
          />
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-[#eceafa] pt-3.5 sm:grid-cols-4 dark:border-white/[0.07]">
        <Fact label="Country">{a.country}</Fact>
        <Fact label="Seats wanted" mono>
          {a.expected_seats}
        </Fact>
        {isPending && (
          <Fact label="Pilot seats on approval" mono>
            {pilotSeats(a.expected_seats)} free
          </Fact>
        )}
        <Fact label="Requested">{historyDate(a.created_at)}</Fact>
      </dl>
      {a.message && (
        <p className={`${TILE} mt-3 whitespace-pre-wrap break-words p-3 text-sm`}>{a.message}</p>
      )}
      {a.decision_reason && (
        <p className={`${MUTED} mt-3 break-words text-xs`}>
          Reviewed {historyDate(a.reviewed_at)}: {a.decision_reason}
        </p>
      )}
    </li>
  );
}

function getReviewDialogTexts(approve, application) {
  const { institution_name: institutionName, email, self_serve: selfServe } = application;
  if (approve && selfServe)
    return {
      title: 'Approve free pilot seats',
      description: `${institutionName} already has its panel; ${email} is its owner. Approving grants the free pilot seats below and emails the owner. No payment starts.`,
      submitLabel: 'Approve pilot seats',
    };
  if (approve)
    return {
      title: 'Approve institution request',
      description: `Create ${institutionName} and invite ${email} as its owner. The invitation lasts 30 days, with reminders on day 2 and day 5. No payment starts.`,
      submitLabel: 'Approve and send invitation',
    };
  return {
    title: 'Decline institution request',
    description: selfServe
      ? 'No free pilot seats. The institution keeps its panel and can still buy seats; pause it from its page if the request is not genuine.'
      : 'Record why this request is being declined. No access will be granted.',
    submitLabel: 'Decline request',
  };
}

function ApplicationReviewForm({ review, saving, error, onClose, onSubmit }) {
  const isApprove = Boolean(review.approve);
  const texts = getReviewDialogTexts(isApprove, review.application);
  const pilotDefault = review.application.pilot_default ?? 1;
  const pilotMax = review.application.pilot_max ?? pilotDefault;
  const submitText = saving ? 'Saving…' : texts.submitLabel;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{texts.title}</DialogTitle>
        <DialogDescription>{texts.description}</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="space-y-4">
        {isApprove && !review.application.self_serve && (
          <label className="block space-y-1.5 text-xs font-semibold">
            Billing currency
            <NativeSelect
              name="currency"
              aria-label="Billing currency"
              className="h-9 text-xs"
              defaultValue={defaultCurrency(review.application.country)}
            >
              <option value="USD">USD — US Dollar</option>
              <option value="BDT">BDT — Bangladeshi Taka</option>
            </NativeSelect>
          </label>
        )}
        {isApprove && (
          <label className="block space-y-1.5 text-xs font-semibold">
            Free pilot seats
            <input
              className={INPUT}
              type="number"
              name="pilot_seats"
              aria-label="Free pilot seats"
              defaultValue={pilotDefault}
              min={0}
              max={pilotMax}
              step={1}
              required
            />
            <span className="block font-normal text-muted-foreground">
              Suggested {pilotDefault} for {review.application.expected_seats} requested seats (10%,
              at most {pilotMax}). Pro access for 14 days each, to hand out within 45 days. Use 0
              for none.
            </span>
          </label>
        )}
        <label className="block space-y-1.5 text-xs font-semibold">
          Review reason
          <textarea
            className={INPUT}
            name="reason"
            aria-label="Review reason"
            required
            minLength={1}
            maxLength={1000}
            rows={3}
            placeholder="Explain the review decision or audit notes..."
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-[rgb(var(--signal-fault))]">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e4e2f0] dark:border-white/10">
          <button type="button" className={SECONDARY} disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button className={BUTTON} disabled={saving}>
            {submitText}
          </button>
        </div>
      </form>
    </>
  );
}

function ApplicationReviewDialog({ review, saving, error, onClose, onSubmit }) {
  const handleOpenChange = (open) => {
    if (!open && !saving) {
      onClose();
    }
  };

  return (
    <Dialog open={Boolean(review)} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md rounded-2xl">
        {review && (
          <ApplicationReviewForm
            review={review}
            saving={saving}
            error={error}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ApplicationsListFooter({ busy, error, entriesCount, nextCursor, onLoadMore }) {
  const hasNoResults = !busy && !error && entriesCount === 0;

  return (
    <>
      {busy && (
        <p role="status" className={`${MUTED} text-sm`}>
          Loading requests…
        </p>
      )}

      {hasNoResults && (
        <Empty
          icon={Inbox}
          title="No matching requests"
          description="New institution applications appear here. Try another status or search."
        />
      )}

      {nextCursor && (
        <button className={SECONDARY} disabled={busy} onClick={() => onLoadMore(nextCursor)}>
          Load older requests
        </button>
      )}
    </>
  );
}

function useApplicationsList({ status, query, onPendingCountChanged, review, saving }) {
  const [entries, setEntries] = useState([]);
  const [page, setPage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);

  const load = useCallback(
    async (cursor = null) => {
      const version = ++generation.current;
      setBusy(true);
      setError('');
      try {
        const response = await institutionRequest('applications_list', {
          status,
          search: query,
          ...cursor,
        });
        if (version !== generation.current) return;
        setEntries((old) => (cursor ? [...old, ...response.entries] : response.entries));
        setPage(response);
        onPendingCountChanged?.(response.pending_count);
      } catch (e) {
        if (version === generation.current) setError(e.message);
      } finally {
        if (version === generation.current) setBusy(false);
      }
    },
    [status, query, onPendingCountChanged]
  );

  useEffect(() => {
    const requestGeneration = generation;
    setEntries([]);
    setPage(null);
    load();
    return () => {
      requestGeneration.current++;
    };
  }, [load]);

  useEffect(() => {
    const refresh = () => {
      if (shouldSkipAutoRefresh(Boolean(review), saving)) return;
      load();
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, review, saving]);

  return { entries, page, busy, error, setError, load };
}

export default function InstitutionApplications({ onApproved, onPendingCountChanged }) {
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [review, setReview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  const { entries, page, busy, error, setError, load } = useApplicationsList({
    status,
    query,
    onPendingCountChanged,
    review,
    saving,
  });

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    setError('');
    try {
      const response = await institutionRequest(
        review.approve ? 'application_approve' : 'application_decline',
        { application_id: review.application.id, ...fields }
      );
      setResult(response);
      setReview(null);
      await load();
      if (review.approve) onApproved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStartReview = (application, approve) => {
    setError('');
    setReview({ application, approve });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setQuery(search.trim());
  };

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold">Institution requests</h2>
        <p className={`${MUTED} mt-1 text-sm`}>
          Approving gives free pilot seats: 10% of the request, up to 5. Applicants can already buy
          seats.
        </p>
      </div>

      <ApplicationFilters
        status={status}
        onStatusChange={setStatus}
        search={search}
        onSearchChange={setSearch}
        onSearchSubmit={handleSearchSubmit}
        onRefresh={() => load()}
        busy={busy}
        saving={saving}
        hasReview={Boolean(review)}
      />

      {error && (
        <div role="alert" className={`${PANEL} p-3 text-sm text-[rgb(var(--signal-fault))]`}>
          {error}{' '}
          {!review && (
            <button className="ml-2 underline" onClick={() => load()}>
              Try again
            </button>
          )}
        </div>
      )}

      <ApplicationResultBanner result={result} onDismiss={() => setResult(null)} />

      <ul className="space-y-3">
        {entries.map((a) => (
          <ApplicationItem key={a.id} a={a} saving={saving} onStartReview={handleStartReview} />
        ))}
      </ul>

      <ApplicationsListFooter
        busy={busy}
        error={error}
        entriesCount={entries.length}
        nextCursor={page?.next_cursor}
        onLoadMore={load}
      />

      <ApplicationReviewDialog
        review={review}
        saving={saving}
        error={error}
        onClose={() => setReview(null)}
        onSubmit={submit}
      />
    </section>
  );
}
