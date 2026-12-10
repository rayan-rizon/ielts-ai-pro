import React, { useEffect, useRef, useState } from 'react';
import { FileUp, Link2, Mail, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { MUTED, NUM, PANEL } from '@/features/dashboard/components/primitives';
import { NativeSelect } from '../NativeSelect';
import { FIELD } from '../entry/AuthFields';
import { JoinLinkPanel } from '../JoinLinkPanel';
import { SmoothHeight } from '../entry/EntryMotion';
import { FadeSwap, SlidingPill } from '../motion/PanelMotion';
import { parseStudentCsv } from '../../services/csv';
import { pickAllocation } from '../../services/joinLinks';

const METHODS = [
  { key: 'email', label: 'Email', icon: Mail },
  { key: 'list', label: 'Upload a list', icon: FileUp },
  { key: 'link', label: 'Join link', icon: Link2 },
];

export const PRIMARY_BUTTON =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#5a63df] px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-[#4d55c7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/40 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50';

const freeIn = (seats, orderId) =>
  seats.filter((s) => s.order_id === orderId && s.status === 'available').length;

function allocationLabel(order, free) {
  const plan = order.tier === 'premium' ? 'Premium' : 'Pro';
  const length = order.months
    ? `${order.months} ${order.months === 1 ? 'month' : 'months'}`
    : `${order.access_days} days`;
  const kind = order.source === 'complimentary' ? 'free seats' : 'purchased';
  return `${plan}, ${length}, ${kind} (${free} left)`;
}

function MethodTabs({ value, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="How to add students"
      className="grid grid-cols-3 gap-1 rounded-xl border border-[#e4e2f0] bg-[#f4f3fb] p-1 sm:inline-grid dark:border-white/10 dark:bg-white/[0.03]"
    >
      {METHODS.map(({ key, label, icon: Icon }) => {
        const on = key === value;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            id={`add-${key}-tab`}
            aria-selected={on}
            aria-controls={`add-${key}-panel`}
            onClick={() => onChange(key)}
            className={cn(
              'relative isolate inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
              on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {on && (
              <SlidingPill
                group="add-students-method"
                className="rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:bg-white/10"
              />
            )}
            <Icon className="hidden h-3.5 w-3.5 sm:block" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

function EmailInvite({ orderId, batchId, act, busy, disabled }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const send = async (e) => {
    e.preventDefault();
    const result = await act('invite', {
      email: email.trim(),
      name: name.trim(),
      order_id: orderId,
      ...(batchId ? { batch_id: batchId } : {}),
    });
    if (result) {
      setEmail('');
      setName('');
    }
  };
  return (
    <form onSubmit={send} className="grid gap-3 sm:grid-cols-[1.3fr_1fr_auto] sm:items-end">
      <label className="block text-[13px] font-bold text-foreground">
        Student email
        <input
          id="invite-email"
          type="email"
          required
          value={email}
          disabled={disabled}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="student@example.com"
          className={cn(FIELD, 'mt-1')}
        />
      </label>
      <label className="block text-[13px] font-bold text-foreground">
        Name <span className="font-normal text-muted-foreground">(optional)</span>
        <input
          value={name}
          disabled={disabled}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          className={cn(FIELD, 'mt-1')}
        />
      </label>
      <button type="submit" disabled={disabled || busy || !email} className={PRIMARY_BUTTON}>
        <Mail className="h-4 w-4" />
        Send invite
      </button>
      <p className={cn(MUTED, 'text-xs sm:col-span-3')}>
        They get an email with a button. Access starts when they accept.
      </p>
    </form>
  );
}

function CsvRows({ rows }) {
  return (
    <ul className="max-h-48 divide-y divide-[#eceafa] overflow-y-auto rounded-lg border border-[#e4e2f0] bg-white text-xs dark:divide-white/[0.06] dark:border-white/10 dark:bg-white/[0.02]">
      {rows.map((r) => (
        <li key={r.row} className="flex items-center justify-between gap-3 px-3 py-2">
          <span className="min-w-0 truncate text-foreground">
            {r.email} {r.name && <span className="text-muted-foreground">({r.name})</span>}
          </span>
          <span
            className={cn(
              'shrink-0 font-semibold',
              r.error ? 'text-[rgb(var(--signal-fault))]' : 'text-[rgb(var(--signal-ok))]'
            )}
          >
            {r.error || 'Ready'}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ImportResults({ results }) {
  if (!results.length) return null;
  const sent = results.filter((r) => !r.delivery_error).length;
  return (
    <div className="space-y-1.5 text-xs">
      <p className="font-semibold text-foreground">
        <span className={NUM}>{sent}</span> of <span className={NUM}>{results.length}</span>{' '}
        invitations sent
      </p>
      {results
        .filter((r) => r.delivery_error)
        .map((r) => (
          <p key={r.email} className="text-[rgb(var(--signal-fault))]">
            {r.email}: {r.delivery_error}
            {r.url && (
              <a
                className="ml-2 font-semibold underline"
                href={r.url}
                target="_blank"
                rel="noreferrer"
              >
                Invitation link
              </a>
            )}
          </p>
        ))}
    </div>
  );
}

async function readCsv(file, setCsv, setImportResults) {
  if (!file) return;
  try {
    setCsv(parseStudentCsv(await file.text()));
    setImportResults([]);
  } catch (err) {
    toast.error(err.message);
  }
}

function CsvPicker({ disabled, onFile }) {
  return (
    <label
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#cfcde6] bg-[#fbfbfe] px-4 py-6 text-center transition-colors hover:border-[#5a63df]/60 dark:border-white/15 dark:bg-white/[0.02]',
        disabled && 'pointer-events-none opacity-60'
      )}
    >
      <FileUp className="h-5 w-5 text-[#5a63df]" aria-hidden="true" />
      <span className="text-[13px] font-semibold text-foreground">Choose a CSV file</span>
      <span className={cn(MUTED, 'text-xs')}>
        One student per row: email, then name. Up to 50 per batch.
      </span>
      <input
        type="file"
        accept=".csv,text/csv"
        disabled={disabled}
        aria-label="Student list CSV"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </label>
  );
}

function CsvReview({ csv, importCsv, busy, disabled }) {
  const ready = csv.filter((r) => !r.error).length;
  return (
    <>
      <CsvRows rows={csv} />
      <button
        type="button"
        disabled={disabled || busy || !ready}
        onClick={importCsv}
        className={PRIMARY_BUTTON}
      >
        {busy ? 'Sending…' : `Send ${ready} ${ready === 1 ? 'invitation' : 'invitations'}`}
      </button>
    </>
  );
}

function ListUpload({ csv, setCsv, importResults, setImportResults, importCsv, busy, disabled }) {
  return (
    <div className="space-y-3">
      <CsvPicker disabled={disabled} onFile={(file) => readCsv(file, setCsv, setImportResults)} />
      {csv && <CsvReview csv={csv} importCsv={importCsv} busy={busy} disabled={disabled} />}
      <ImportResults results={importResults} />
    </div>
  );
}

function NoFreeSeats({ onBuySeats }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-[#cfcde6] bg-[#fbfbfe] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/15 dark:bg-white/[0.02]">
      <div>
        <p className="text-sm font-bold text-foreground">No free seats to hand out</p>
        <p className={cn(MUTED, 'mt-0.5 text-[13px]')}>
          Buy seats first. Each seat lets you add one student.
        </p>
      </div>
      {onBuySeats && (
        <button type="button" onClick={onBuySeats} className={PRIMARY_BUTTON}>
          <ShoppingBag className="h-4 w-4" />
          Buy seats
        </button>
      )}
    </div>
  );
}

function PickerRow({ label, value, onChange, options }) {
  return (
    <label className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-foreground">
      {label}
      <NativeSelect
        aria-label={label}
        wrapperClassName="w-auto"
        className="h-8 text-xs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

// Which allocation the seats come from (only asked when there is a choice) and which batch.
function Pickers({ usable, seats, chosen, setOrderId, batches, batchId, onBatchChange }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      {usable.length > 1 && (
        <PickerRow
          label="Use seats from"
          value={chosen}
          onChange={setOrderId}
          options={usable.map((o) => [o.id, allocationLabel(o, freeIn(seats, o.id))])}
        />
      )}
      {batches?.length > 0 && (
        <PickerRow
          label="Add to batch"
          value={batchId || ''}
          onChange={onBatchChange}
          options={[['', 'No batch'], ...batches.map((b) => [b.id, b.name])]}
        />
      )}
    </div>
  );
}

function MethodPanel({ method, chosen, props, disabled }) {
  const { institution, allocations, seats, joinLinks, act, busy, upload, batchId } = props;
  let body;
  if (method === 'list') body = <ListUpload {...upload} busy={busy} disabled={disabled} />;
  else if (method === 'link')
    body = (
      <JoinLinkPanel
        embedded
        orderId={chosen}
        batchId={batchId}
        {...{ institution, allocations, seats, joinLinks, act, busy }}
      />
    );
  else
    body = (
      <EmailInvite orderId={chosen} batchId={batchId} act={act} busy={busy} disabled={disabled} />
    );
  return (
    <SmoothHeight>
      <FadeSwap swapKey={method}>
        <div role="tabpanel" id={`add-${method}-panel`} aria-labelledby={`add-${method}-tab`}>
          {body}
        </div>
      </FadeSwap>
    </SmoothHeight>
  );
}

function FreeSeatCount({ free }) {
  if (!free) return null;
  return (
    <p className={cn(MUTED, 'mt-1 text-[13px]')}>
      <span className={cn(NUM, 'font-semibold text-foreground')}>{free}</span>{' '}
      {free === 1 ? 'free seat' : 'free seats'} to hand out
    </p>
  );
}

// Picks the allocation to hand seats from: the owner's choice while it still has free seats.
function useChosenAllocation({ allocations, seats, orderId, setOrderId }) {
  const usable = allocations.filter((o) => freeIn(seats, o.id) > 0);
  const chosen = usable.length ? pickAllocation(usable, orderId) : '';
  useEffect(() => {
    if (chosen && chosen !== orderId) setOrderId(chosen);
  }, [chosen, orderId, setOrderId]);
  const free = usable.reduce((sum, o) => sum + freeIn(seats, o.id), 0);
  return { usable, chosen, free };
}

// "Invite students" elsewhere on the page: bring this panel into view, switch to email and
// put the cursor in the email field, with a short highlight so the eye lands here.
function useInviteCall(call, setMethod) {
  const ref = useRef(null);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    // Only a click from just now counts; revisiting the tab later should not flash again.
    if (!call || Date.now() - call.at > 2000) return undefined;
    setMethod('email');
    setFlash(true);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const frame = requestAnimationFrame(() => {
      ref.current?.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      document.getElementById('invite-email')?.focus({ preventScroll: true });
    });
    const timer = setTimeout(() => setFlash(false), 1400);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [call, setMethod]);
  return { ref, flash };
}

// One place to add students: pick how, the free seats are chosen for you.
export function AddStudents(props) {
  const { institution, seats, setOrderId, onBuySeats } = props;
  const [method, setMethod] = useState('email');
  const { usable, chosen, free } = useChosenAllocation(props);
  const invite = useInviteCall(props.inviteCall, setMethod);
  const disabled = institution.status !== 'active';
  return (
    <section
      ref={invite.ref}
      aria-labelledby="add-students"
      className={cn(
        PANEL,
        'scroll-mt-6 p-5 transition-shadow duration-500 sm:p-6',
        invite.flash &&
          'ring-2 ring-[#5a63df]/45 ring-offset-2 ring-offset-[#f3f3f8] dark:ring-offset-[#0a0a0d]'
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="add-students" className="text-base font-extrabold text-foreground">
            Add students
          </h2>
          <FreeSeatCount free={free} />
        </div>
        {usable.length > 0 && <MethodTabs value={method} onChange={setMethod} />}
      </div>
      {usable.length === 0 ? (
        <div className="mt-4">
          <NoFreeSeats onBuySeats={onBuySeats} />
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <Pickers
            usable={usable}
            seats={seats}
            chosen={chosen}
            setOrderId={setOrderId}
            batches={props.batches}
            batchId={props.batchId}
            onBatchChange={props.onBatchChange}
          />
          <MethodPanel method={method} chosen={chosen} props={props} disabled={disabled} />
        </div>
      )}
    </section>
  );
}

export default AddStudents;
