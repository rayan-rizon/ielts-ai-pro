import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Copy, Link2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { MICRO, MUTED, NUM, Pill } from '@/features/dashboard/components/primitives';
import { NativeSelect } from './NativeSelect';
import { date } from './institutionUtils';
import { joinLinkPayload, joinLinkState, joinUrl, pickAllocation } from '../services/joinLinks';

function freeSeats(seats, orderId) {
  return seats.filter((s) => s.order_id === orderId && s.status === 'available').length;
}

function shareMessage(institution, link) {
  return `Join ${institution.name} on IELTS Ai Pro: ${joinUrl(link.code)} (code ${link.code})`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied');
  } catch {
    toast.error('Copy failed; select the link and copy it');
  }
}

function CreateJoinLinkForm({ allocations, seats, act, busy, disabled, orderId, batchId }) {
  const usable = allocations.filter((o) => freeSeats(seats, o.id) > 0);
  if (!usable.length) {
    return (
      <p className="text-xs text-muted-foreground">
        No allocation has free seats. Buy seats or ask for free seats before sharing a join link.
      </p>
    );
  }
  return (
    <JoinLinkFields
      usable={usable}
      seats={seats}
      act={act}
      busy={busy}
      disabled={disabled}
      fixedOrderId={orderId}
      batchId={batchId}
    />
  );
}

function AllocationSelect({ usable, seats, value, onChange }) {
  return (
    <label className="block text-xs font-semibold text-foreground">
      Allocation
      <NativeSelect
        wrapperClassName="mt-1.5"
        aria-label="Join link allocation"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {usable.map((o) => (
          <option key={o.id} value={o.id}>
            {o.tier.toUpperCase()} · {o.months ? `${o.months} months` : `${o.access_days} days`} ·{' '}
            {freeSeats(seats, o.id)} free
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

// fixedOrderId: the caller already chose the seats, so no allocation picker here.
function JoinLinkFields({ usable, seats, act, busy, disabled, fixedOrderId, batchId }) {
  const [picked, setOrderId] = useState('');
  const orderId = fixedOrderId || picked;
  const [maxUses, setMaxUses] = useState('');
  const [days, setDays] = useState(14);
  const chosen = pickAllocation(usable, orderId);
  const available = freeSeats(seats, chosen);
  const create = () =>
    act('join_link_create', {
      ...joinLinkPayload({ orderId: chosen, maxUses, days, available }),
      ...(batchId ? { batch_id: batchId } : {}),
    }).then((result) => result && setMaxUses(''));
  return (
    <div
      className={cn(
        'grid gap-3 sm:items-end',
        fixedOrderId ? 'sm:grid-cols-[8rem_8rem_auto]' : 'sm:grid-cols-[1fr_7rem_7rem_auto]'
      )}
    >
      {!fixedOrderId && (
        <AllocationSelect usable={usable} seats={seats} value={chosen} onChange={setOrderId} />
      )}
      <label className="block text-xs font-semibold text-foreground">
        Students
        <Input
          type="number"
          min="1"
          max={available}
          aria-label="Join link student limit"
          placeholder={String(available)}
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value)}
          className="mt-1.5 h-9 font-mono text-xs"
        />
      </label>
      <label className="block text-xs font-semibold text-foreground">
        Days open
        <Input
          type="number"
          min="1"
          max="90"
          aria-label="Join link days open"
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className="mt-1.5 h-9 font-mono text-xs"
        />
      </label>
      <Button size="sm" className="h-9" disabled={busy || disabled} onClick={create}>
        <Link2 className="mr-1.5 h-3.5 w-3.5" />
        Create link
      </Button>
    </div>
  );
}

function JoinLinkRow({ institution, link, act, busy }) {
  const state = joinLinkState(link);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn(NUM, 'text-sm font-bold tracking-wider text-foreground')}>
            {link.code}
          </span>
          <Pill tone={state.tone} className="text-[10px] font-bold">
            {state.label}
          </Pill>
        </div>
        <p className={cn(MUTED, 'text-[11px]')}>
          <span className={NUM}>
            {link.used_count}/{link.max_uses}
          </span>{' '}
          joined · open until {date(link.expires_at)}
        </p>
      </div>
      {state.live && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => copyText(joinUrl(link.code))}>
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            Copy link
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareMessage(institution, link))}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
              WhatsApp
            </a>
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={busy}
            onClick={() => act('join_link_revoke', { join_link_id: link.id })}
          >
            Turn off
          </Button>
        </div>
      )}
    </li>
  );
}

function JoinLinkList({ institution, joinLinks, act, busy }) {
  if (!joinLinks.length) return null;
  return (
    <div>
      <p className={cn(MICRO, MUTED)}>Your links</p>
      <ul className="divide-y divide-[#e4e2f0] dark:divide-white/[0.07]">
        {joinLinks.map((link) => (
          <JoinLinkRow key={link.id} institution={institution} link={link} act={act} busy={busy} />
        ))}
      </ul>
    </div>
  );
}

export function JoinLinkPanel({
  institution,
  allocations,
  seats,
  joinLinks,
  act,
  busy,
  embedded,
  orderId,
  batchId,
}) {
  const statusActive = institution.status === 'active';
  const body = (
    <>
      <CreateJoinLinkForm
        allocations={allocations}
        seats={seats}
        act={act}
        busy={busy}
        disabled={!statusActive}
        orderId={embedded ? orderId : undefined}
        batchId={embedded ? batchId : undefined}
      />
      <JoinLinkList institution={institution} joinLinks={joinLinks} act={act} busy={busy} />
    </>
  );
  if (embedded)
    return (
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Post one link in your class group. Each student who opens it and signs in takes a free
          seat, up to the limit you set.
        </p>
        {body}
      </div>
    );
  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-primary dark:bg-[#8f97ff]" />
          <h2 className="text-base font-bold text-foreground">Join link</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Share one link in your class group. Each student who opens it and signs in takes a free
          seat from the allocation, up to the limit you set. No email list needed.
        </p>
      </div>
      {body}
    </Card>
  );
}

export default JoinLinkPanel;
