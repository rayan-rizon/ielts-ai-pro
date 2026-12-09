import React from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, ExternalLink, Gift, Pencil, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { MUTED, Pill } from '@/features/dashboard/components/primitives';
import { StatusBadge } from '../StatusBadge';
import { TAB_LABELS } from '../institutionUtils';
import { PauseInstitutionButton } from './PauseInstitution';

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

export function WorkspaceHeader({
  institution,
  admin,
  refreshing,
  busy,
  onRefresh,
  open,
  onStatusChange,
}) {
  const ownerJoined = Boolean(institution.owner_auth_id);
  return (
    <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            {institution.name}
          </h1>
          <StatusBadge status={institution.status} />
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
        </div>
        <p className={cn(MUTED, 'flex flex-wrap items-center gap-x-3 gap-y-1 text-xs')}>
          <span className="inline-flex items-center gap-1.5">
            Owner <span className="font-semibold text-foreground">{institution.owner_email}</span>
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
      </div>
      {admin && (
        <AdminActions
          institution={institution}
          open={open}
          busy={busy}
          onStatusChange={onStatusChange}
        />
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
        '-mb-px shrink-0 border-b-2 px-2.5 pb-2.5 pt-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
        activeTab === t
          ? 'border-[#5a63df] text-foreground'
          : 'border-transparent text-muted-foreground hover:text-foreground'
      )}
    >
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
