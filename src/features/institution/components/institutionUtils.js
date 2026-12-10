import { fromStripeAmount } from '../../../../supabase/functions/_shared/planPricing.ts';

export const date = (value) => (value ? new Date(value).toLocaleDateString() : '—');

// Taka is charged in whole taka and shown as ৳, not "BDT", so it reads like a local price.
const currencyFormat = (currency) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    ...(String(currency).toUpperCase() === 'BDT' ? { maximumFractionDigits: 0 } : {}),
  });

export const isTaka = (currency) => String(currency || '').toUpperCase() === 'BDT';

export const money = (minor, currency) =>
  currencyFormat(currency).format(fromStripeAmount(minor, currency));

// For amounts already in major units, such as a quoted seat rate.
export const price = (major, currency) => currencyFormat(currency).format(Number(major));

export const TABS = ['overview', 'students', 'subscription', 'billing', 'settings'];
export const ADMIN_TABS = [...TABS, 'pricing', 'history'];

export const TAB_LABELS = {
  overview: 'Overview',
  students: 'Students',
  subscription: 'Buy seats',
  billing: 'Billing',
  settings: 'Settings',
  pricing: 'Pricing',
  history: 'History',
};

export const SEAT_LABELS = {
  available: 'Available seats',
  invited: 'Invitations sent',
  waiting: 'Waiting seats',
  active: 'Active students',
};
