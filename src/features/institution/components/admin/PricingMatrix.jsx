import React from 'react';
import { Plus, Tags } from 'lucide-react';
import { AdminButton, Empty, MICRO, MUTED, NUM, PANEL } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';
import { INSTITUTION_BONUS_TIERS } from '../../../../../supabase/functions/_shared/institutionPricing.ts';
import { price } from '../institutionUtils';
import { pricingGrid } from '../../services/pricingGrid';

const BONUS_NOTE = [...INSTITUTION_BONUS_TIERS]
  .reverse()
  .map((tier) => `${tier.min}+ seats get ${tier.seats} free`)
  .join(' · ');

function RateCell({ rule, currency, standard, onEdit }) {
  if (!rule) return <td className={cn(MUTED, 'px-3 py-2.5 text-[11px]')}>—</td>;
  const off =
    rule.kind === 'bulk' && standard
      ? Math.round((1 - Number(rule.amount) / Number(standard.amount)) * 100)
      : null;
  return (
    <td className="px-1.5 py-1.5">
      <button
        type="button"
        onClick={() => onEdit(rule)}
        aria-label={`Edit ${rule.kind === 'bulk' ? `${rule.quantity}+ seat` : 'standard'} ${rule.tier} ${rule.months}-month ${currency} rate`}
        className={cn(
          'w-full rounded-md px-1.5 py-1 text-left transition-colors hover:bg-[#5a63df]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
          !rule.enabled && 'opacity-45'
        )}
      >
        <span className={cn(NUM, 'block text-xs font-bold text-stone-900 dark:text-stone-50')}>
          {price(rule.amount, currency)}
        </span>
        <span className={cn(MUTED, 'block text-[10px]')}>
          {rule.enabled ? (off > 0 ? `${off}% off` : 'per seat') : 'off'}
        </span>
      </button>
    </td>
  );
}

function CurrencyTable({ group, onEdit }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] table-fixed text-left">
        <caption className={cn(MICRO, MUTED, 'px-3.5 pb-1 pt-3 text-left')}>
          {group.currency}
        </caption>
        <colgroup>
          <col className="w-[28%]" />
        </colgroup>
        <thead>
          <tr className={cn(MICRO, MUTED)}>
            <th scope="col" className="px-3.5 py-1.5 font-bold">
              Plan
            </th>
            <th scope="col" className="px-3 py-1.5 font-bold">
              Standard
            </th>
            {group.thresholds.map((seats) => (
              <th key={seats} scope="col" className="px-3 py-1.5 font-bold">
                {seats}+ seats
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200/70 dark:divide-white/[0.06]">
          {group.rows.map((row) => (
            <tr key={row.key}>
              <th
                scope="row"
                className="px-3.5 py-2 text-xs font-bold text-stone-800 dark:text-stone-100"
              >
                {row.tier === 'premium' ? 'Premium' : 'Pro'}{' '}
                <span className={cn(MUTED, 'font-medium')}>
                  · {row.months} {row.months === 1 ? 'month' : 'months'}
                </span>
              </th>
              <RateCell rule={row.standard} currency={group.currency} onEdit={onEdit} />
              {group.thresholds.map((seats) => (
                <RateCell
                  key={seats}
                  rule={row.bulk[seats]}
                  standard={row.standard}
                  currency={group.currency}
                  onEdit={onEdit}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Global price book as plan × seat-threshold grids, one per currency, instead of a 30-row list.
export function PricingMatrix({ rules, onAdd, onEdit }) {
  const groups = pricingGrid(rules);
  return (
    <section aria-label="Default and bulk pricing" className={cn(PANEL, 'overflow-hidden')}>
      <div className="flex flex-col gap-2 border-b border-stone-200/80 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.07]">
        <div>
          <h2 className="text-[13px] font-extrabold text-stone-900 dark:text-stone-50">
            Default and bulk pricing
          </h2>
          <p className={cn(MUTED, 'text-[11px]')}>
            Per-seat rates for institutions without negotiated prices. A bulk rate applies to every
            seat in one order. {BONUS_NOTE}, same plan.
          </p>
        </div>
        <AdminButton variant="outline" size="sm" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" />
          Add pricing
        </AdminButton>
      </div>
      {groups.length ? (
        <div className="divide-y divide-stone-200/80 pb-2 dark:divide-white/[0.07]">
          {groups.map((group) => (
            <CurrencyTable key={group.currency} group={group} onEdit={onEdit} />
          ))}
        </div>
      ) : (
        <Empty icon={Tags} title="No default prices yet">
          Add a default rate for each plan and currency before institutions can buy seats.
        </Empty>
      )}
    </section>
  );
}

export default PricingMatrix;
