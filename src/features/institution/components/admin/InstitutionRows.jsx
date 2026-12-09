import React from 'react';
import { Building2, ChevronRight } from 'lucide-react';
import { Empty, MICRO, MUTED, PANEL, Pill } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';
import { StatusBadge } from '../StatusBadge';
import { ownerStatus } from '../../services/ownerInvites';

const COLUMNS =
  'md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_6rem_4rem_6.5rem_1rem] md:gap-4';

function updatedLabel(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function InstitutionRow({ institution, onSelect }) {
  const owner = ownerStatus(institution);
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(institution.id)}
        aria-label={`Manage ${institution.name}`}
        className={cn(
          COLUMNS,
          'group flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-3 text-left transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5a63df] dark:hover:bg-white/[0.03]'
        )}
      >
        <span className="min-w-0 basis-full md:basis-auto">
          <span className="block truncate text-[13px] font-bold text-stone-900 group-hover:text-[#5a63df] dark:text-stone-50">
            {institution.name}
          </span>
          <span className={cn(MUTED, 'block truncate text-[11px]')}>{institution.owner_email}</span>
        </span>
        <span>
          <Pill tone={owner.tone}>{owner.label}</Pill>
        </span>
        <span>
          <StatusBadge status={institution.status} />
        </span>
        <span className="font-mono text-[11px] font-bold text-stone-600 dark:text-stone-300">
          {institution.currency}
        </span>
        <span className={cn(MUTED, 'text-[11px] tabular-nums')}>
          {updatedLabel(institution.updated_at)}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="ml-auto h-3.5 w-3.5 text-stone-300 transition-transform group-hover:translate-x-0.5 dark:text-stone-600"
        />
      </button>
    </li>
  );
}

export function InstitutionRows({ institutions, search, onSelect }) {
  if (!institutions.length) {
    return (
      <div className={PANEL}>
        <Empty icon={Building2} title={search ? 'No matching institutions' : 'No institutions yet'}>
          {search
            ? `Nothing matches "${search}". Try a name, email or currency.`
            : 'Approve a request or create an institution to get started.'}
        </Empty>
      </div>
    );
  }
  return (
    <div className={cn(PANEL, 'overflow-hidden')}>
      <div
        aria-hidden="true"
        className={cn(
          COLUMNS,
          MICRO,
          MUTED,
          'hidden border-b border-stone-200/80 px-3.5 py-2 dark:border-white/[0.07]'
        )}
      >
        <span>Institution</span>
        <span>Owner</span>
        <span>Status</span>
        <span>Currency</span>
        <span>Updated</span>
        <span />
      </div>
      <ul className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
        {institutions.map((institution) => (
          <InstitutionRow key={institution.id} institution={institution} onSelect={onSelect} />
        ))}
      </ul>
    </div>
  );
}

export default InstitutionRows;
