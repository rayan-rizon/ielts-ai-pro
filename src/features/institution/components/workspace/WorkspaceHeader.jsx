import React from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ExternalLink,
  Gift,
  Pencil,
  RefreshCw,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { MUTED, Pill } from '@/features/dashboard/components/primitives';
import { StatusBadge } from '../StatusBadge';
import { TAB_LABELS } from '../institutionUtils';
import { PauseInstitutionButton } from './PauseInstitution';
import { SlidingPill } from '../motion/PanelMotion';

const QUIET =
  'h-8 gap-1.5 px-2.5 text-xs font-semibold text-muted-foreground hover:bg-[#5a63df]/[0.06] hover:text-[#5a63df] dark:hover:text-[#c3c7ff]';

function AdminActions({ institution, open, busy, onStatusChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button variant="ghost" size="sm" className={QUIET} asChild>
        <Link to={`/institution?institution=${institution.id}`}>
          <ExternalLink className="h-3.5 w-3.5" />
          Owner view
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={QUIET}
        onClick={() => open('update', 'Edit institution')}
      >
        <Pencil className="h-3.5 w-3.5" />
        Edit institution
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={QUIET}
        onClick={() => open('pricing', 'Set institution pricing')}
      >
        <DollarSign className="h-3.5 w-3.5" />
        Set pricing
      </Button>
      <PauseInstitutionButton status={institution.status} busy={busy} onChange={onStatusChange} />
      <Button
        size="sm"
        disabled={busy}
        className="ml-1 h-8 gap-1.5 bg-[#5a63df] px-3 text-xs font-bold text-white hover:bg-[#4d55c7]"
        onClick={() => open('grant', 'Grant free seats')}
      >
        <Gift className="h-3.5 w-3.5" />
        Grant free seats
      </Button>
    </div>
  );
}

function initials(name = '') {
  const words = name
    .replace(/^the\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

// The centre's own mark: its uploaded logo, or its initials on the accent tint.
function Monogram({ institution }) {
  if (institution.logo_url)
    return (
      <img
        src={institution.logo_url}
        alt=""
        className="h-10 w-10 shrink-0 rounded-xl sm:h-12 sm:w-12 border border-[#e4e2f0] bg-white object-contain p-1 dark:border-white/10"
      />
    );
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:h-12 sm:w-12 border-[#5a63df]/20 bg-[#5a63df]/[0.08] text-base font-extrabold tracking-tight text-[#4d56cf] dark:border-[#8f97ff]/25 dark:bg-[#8f97ff]/[0.12] dark:text-[#c3c7ff]"
    >
      {initials(institution.name)}
    </span>
  );
}

const PRIMARY =
  'h-9 gap-1.5 bg-[#5a63df] px-3.5 text-[13px] font-bold text-white hover:bg-[#4d55c7] focus-visible:ring-2 focus-visible:ring-[#5a63df]/40';
const SECONDARY =
  'h-9 gap-1.5 border-[#e4e2f0] bg-white px-3.5 text-[13px] font-semibold text-slate-800 hover:border-[#5a63df]/40 hover:bg-white hover:text-[#4d56cf] dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-100 dark:hover:text-white';

// The two jobs an owner comes back for.
function OwnerActions({ busy, onAction }) {
  if (!onAction) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        className={SECONDARY}
        onClick={() => onAction('subscription')}
      >
        <ShoppingBag className="h-4 w-4" />
        Buy seats
      </Button>
      <Button size="sm" disabled={busy} className={PRIMARY} onClick={() => onAction('students')}>
        <UserPlus className="h-4 w-4" />
        Invite students
      </Button>
    </div>
  );
}

function RefreshButton({ busy, refreshing, onRefresh }) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={busy || refreshing}
      aria-label="Refresh institution details"
      title="Refresh"
      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[#5a63df]/[0.06] hover:text-[#5a63df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] disabled:opacity-50"
    >
      <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
    </button>
  );
}

function HeaderMeta({ institution, admin }) {
  const ownerJoined = Boolean(institution.owner_auth_id);
  return (
    <p className={cn(MUTED, 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs')}>
      <span className="inline-flex min-w-0 items-center gap-1.5">
        Owner{' '}
        <span className="truncate font-semibold text-foreground">{institution.owner_email}</span>
        {admin && (
          <Pill tone={ownerJoined ? 'ok' : 'warn'} className="text-[10px] font-bold">
            {ownerJoined ? 'Joined' : 'Not joined'}
          </Pill>
        )}
      </span>
      <span>
        Billed in{' '}
        <span className="font-mono font-semibold text-foreground">{institution.currency}</span>
      </span>
    </p>
  );
}

export function WorkspaceHeader({
  institution,
  admin,
  refreshing,
  busy,
  onRefresh,
  open,
  onStatusChange,
  onAction,
}) {
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-3.5">
        <Monogram institution={institution} />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-balance text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-foreground sm:text-[26px]">
              {institution.name}
            </h1>
            <StatusBadge status={institution.status} />
            <RefreshButton busy={busy} refreshing={refreshing} onRefresh={onRefresh} />
          </div>
          <HeaderMeta institution={institution} admin={admin} />
        </div>
      </div>
      {admin ? (
        <AdminActions
          institution={institution}
          open={open}
          busy={busy}
          onStatusChange={onStatusChange}
        />
      ) : (
        <OwnerActions busy={busy || institution.status !== 'active'} onAction={onAction} />
      )}
    </header>
  );
}

// Learner-panel sections first; admin-only sections after a divider so the split is visible.
export function WorkspaceTabs({ tabs, adminTabs, activeTab, onTabSelect }) {
  const renderTab = (t) => (
    <button
      key={t}
      type="button"
      aria-current={activeTab === t ? 'page' : undefined}
      onClick={() => onTabSelect(t)}
      className={cn(
        'relative -mb-px shrink-0 px-2.5 pb-2.5 pt-1 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
        activeTab === t ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {activeTab === t && (
        <SlidingPill
          group="workspace-tab-underline"
          className="inset-x-0 top-auto bottom-0 z-0 h-0.5 rounded-full bg-[#5a63df]"
        />
      )}
      {TAB_LABELS[t]}
    </button>
  );
  const shared = tabs.filter((t) => !adminTabs.includes(t));
  const adminOnly = tabs.filter((t) => adminTabs.includes(t));
  return (
    <nav
      aria-label="Institution sections"
      className="no-scrollbar flex items-end gap-1 overflow-x-auto border-b border-[#e4e2f0] dark:border-white/10"
    >
      {shared.map(renderTab)}
      {adminOnly.length > 0 && (
        <span
          aria-hidden="true"
          className="mx-2 mb-2.5 h-4 w-px shrink-0 bg-[#e4e2f0] dark:bg-white/10"
        />
      )}
      {adminOnly.map(renderTab)}
    </nav>
  );
}
