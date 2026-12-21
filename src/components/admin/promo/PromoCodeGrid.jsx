import { forwardRef } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Calendar, Crown, Percent, Power, Tag, Ticket, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM, MICRO, PANEL, AdminButton, PILL_BASE, pillTone } from '../ui/primitives';

const STATUS_TONE = { active: 'ok', paused: 'warn', expired: 'fault' };

const PromoTypeIcon = ({ promo }) => {
  if (promo.grants_subscription) return <Crown className="w-3 h-3" />;
  if (promo.discount_type === 'percentage') return <Percent className="w-3 h-3" />;
  return <Tag className="w-3 h-3" />;
};

const formatRevenue = (revenue = {}) =>
  Object.entries(revenue)
    .map(([currency, amount]) => `${currency} ${Number(amount).toFixed(2)}`)
    .join(' · ') || 'No revenue';

/** The full code always shows: generated codes differ only near the end. */
const PromoCodeText = ({ code }) => (
  <span
    className={cn(
      NUM,
      'min-w-0 break-all font-black leading-tight text-stone-900 dark:text-stone-50',
      code?.length > 10 ? 'text-[11px] tracking-tighter' : 'text-sm'
    )}
  >
    {code}
  </span>
);

// AnimatePresence mode="popLayout" measures each child through a ref.
const PromoCard = forwardRef(function PromoCard(
  { promo, metrics, index, onToggle, onDelete },
  ref
) {
  const isExpired = Boolean(
    promo.valid_until && promo.valid_until < new Date().toISOString().slice(0, 10)
  );
  const status = isExpired ? 'expired' : promo.is_active ? 'active' : 'paused';
  const usagePercentage = Math.min(((promo.current_uses || 0) / (promo.max_uses || 1)) * 100, 100);
  const grant = promo.grants_subscription;
  return (
    <m.div
      ref={ref}
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ delay: Math.min(index, 8) * 0.02, duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        PANEL,
        'p-3 space-y-2.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-xs hover:border-stone-300 dark:hover:border-white/20',
        (!promo.is_active || isExpired) && 'opacity-60'
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <PromoCodeText code={promo.code} />
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggle(promo.id, promo.is_active)}
            className="h-6 w-6 grid place-items-center rounded-md text-stone-500 dark:text-stone-400 hover:text-[rgb(var(--signal-warn))] hover:bg-[rgb(var(--signal-warn)/0.08)] transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/50"
            aria-label={
              promo.is_active
                ? `Pause promo code ${promo.code}`
                : `Activate promo code ${promo.code}`
            }
            title={promo.is_active ? 'Pause' : 'Activate'}
          >
            <Power className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(promo)}
            className="h-6 w-6 grid place-items-center rounded-md text-stone-500 dark:text-stone-400 hover:text-[rgb(var(--signal-fault))] hover:bg-[rgb(var(--signal-fault)/0.08)] transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--signal-fault))]/50"
            aria-label={`Delete promo code ${promo.code}`}
            title="Delete"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
      <span className={cn(PILL_BASE, pillTone(STATUS_TONE[status]))}>
        {promo.is_signup_offer_template ? `personal offer rule · ${status}` : status}
      </span>
      {(promo.label || promo.marketing_campaign_id) && (
        <p className="text-[10px] font-bold leading-snug text-stone-500 dark:text-stone-400">
          {promo.label || 'Campaign-owned offer'}
        </p>
      )}
      <div className="p-2 rounded-md bg-stone-50 dark:bg-white/3 border border-stone-200/70 dark:border-white/6 flex items-center gap-2">
        <div
          className={cn(
            'w-6 h-6 rounded-md grid place-items-center shrink-0',
            grant
              ? 'bg-indigo-500/8 text-indigo-600 dark:text-indigo-400'
              : 'bg-stone-200/60 dark:bg-white/6 text-stone-600 dark:text-stone-300'
          )}
        >
          <PromoTypeIcon promo={promo} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-[11px] text-stone-900 dark:text-stone-50 truncate">
            {grant ? (
              <span className="capitalize">{grant} access</span>
            ) : (
              <span>
                {promo.discount_value}
                {promo.discount_type === 'percentage' ? '% off' : '$ fixed'}
              </span>
            )}
          </p>
          <p className={cn(MICRO, 'leading-snug text-stone-500 dark:text-stone-400')}>
            {promo.is_signup_offer_template
              ? 'Unique code · 7 days per account'
              : grant
                ? `${promo.subscription_duration_days}d grant`
                : 'first payment · once per account'}
          </p>
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className={cn(MICRO, 'text-stone-500 dark:text-stone-400 flex items-center gap-1')}>
            <Calendar className="w-2.5 h-2.5" />
            {promo.is_signup_offer_template
              ? 'Evergreen'
              : promo.valid_until
                ? new Date(promo.valid_until).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })
                : 'No expiry'}
          </span>
          <span className={cn(NUM, 'text-[10px] font-bold text-stone-600 dark:text-stone-300')}>
            {promo.current_uses || 0}
            {promo.is_signup_offer_template ? ' issued' : `/${promo.max_uses ?? '∞'}`}
          </span>
        </div>
        <div className="h-1 bg-stone-100 dark:bg-white/6 rounded-full overflow-hidden">
          <m.div
            initial={{ width: 0 }}
            animate={{ width: `${usagePercentage}%` }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'h-full rounded-full',
              usagePercentage > 90
                ? 'bg-[rgb(var(--signal-fault))]'
                : grant
                  ? 'bg-indigo-500'
                  : 'bg-[rgb(var(--signal-ok))]'
            )}
          />
        </div>
      </div>
      {metrics && (
        <div className="border-t border-stone-100 pt-2 dark:border-white/6">
          <p className={cn(NUM, 'text-[10px] font-bold text-stone-700 dark:text-stone-200')}>
            {metrics.purchasers || 0} purchasers · {formatRevenue(metrics.net_revenue)}
          </p>
        </div>
      )}
    </m.div>
  );
});

export const PromoCodeGrid = ({
  loading,
  promoCodes,
  intelligence = [],
  onCreate,
  onToggle,
  onDelete,
}) => {
  const metricsById = new Map(intelligence.map((row) => [row.id, row]));
  if (!loading && promoCodes.length === 0) {
    return (
      <div className={cn(PANEL, 'py-20 flex flex-col items-center justify-center text-center')}>
        <Ticket className="w-8 h-8 text-stone-300 dark:text-stone-600 mb-3" />
        <h3 className="font-extrabold text-sm text-stone-900 dark:text-stone-50">
          No promo codes yet
        </h3>
        <p className="text-xs text-stone-500 dark:text-stone-400 max-w-[240px] mx-auto mt-1">
          Create your first campaign to start driving more subscriptions.
        </p>
        <AdminButton className="mt-4" onClick={onCreate}>
          Create promo code
        </AdminButton>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
      <AnimatePresence mode="popLayout">
        {loading
          ? Array.from({ length: 10 }).map((_, index) => (
              <div key={index} className={cn(PANEL, 'h-[168px] animate-pulse')} />
            ))
          : promoCodes.map((promo, index) => (
              <PromoCard
                key={promo.id}
                promo={promo}
                metrics={metricsById.get(promo.id)}
                index={index}
                onToggle={onToggle}
                onDelete={onDelete}
              />
            ))}
      </AnimatePresence>
    </div>
  );
};
