import { resolveSignupCountry } from './geo';
// Every price is decided in supabase/functions/_shared/planPricing.ts, which
// create-checkout-session also imports, so the card and the Stripe charge
// cannot drift apart. These wrappers keep the page's existing call signatures.
import {
  chargesWholeUnits,
  computePlanCharge,
  EXAM_PASS_DISCOUNT,
  EXAM_PASS_MONTHS,
  resolvePriceBook,
  UNCHARGEABLE_CURRENCIES,
} from '../../supabase/functions/_shared/planPricing.ts';

export const countryCurrencyMap = {
  // North America
  US: { currency: 'USD', symbol: '$', rate: 1 },
  CA: { currency: 'CAD', symbol: 'CA$', rate: 1.36 },
  MX: { currency: 'MXN', symbol: 'MX$', rate: 17.0 },
  // Europe
  GB: { currency: 'GBP', symbol: '£', rate: 0.79 },
  DE: { currency: 'EUR', symbol: '€', rate: 0.92 },
  FR: { currency: 'EUR', symbol: '€', rate: 0.92 },
  ES: { currency: 'EUR', symbol: '€', rate: 0.92 },
  IT: { currency: 'EUR', symbol: '€', rate: 0.92 },
  NL: { currency: 'EUR', symbol: '€', rate: 0.92 },
  PT: { currency: 'EUR', symbol: '€', rate: 0.92 },
  BE: { currency: 'EUR', symbol: '€', rate: 0.92 },
  AT: { currency: 'EUR', symbol: '€', rate: 0.92 },
  IE: { currency: 'EUR', symbol: '€', rate: 0.92 },
  GR: { currency: 'EUR', symbol: '€', rate: 0.92 },
  FI: { currency: 'EUR', symbol: '€', rate: 0.92 },
  SE: { currency: 'SEK', symbol: 'kr', rate: 10.5 },
  NO: { currency: 'NOK', symbol: 'kr', rate: 10.8 },
  DK: { currency: 'DKK', symbol: 'kr', rate: 6.9 },
  PL: { currency: 'PLN', symbol: 'zł', rate: 4.0 },
  CZ: { currency: 'CZK', symbol: 'Kč', rate: 23.0 },
  HU: { currency: 'HUF', symbol: 'Ft', rate: 360 },
  RO: { currency: 'RON', symbol: 'lei', rate: 4.6 },
  CH: { currency: 'CHF', symbol: 'CHF', rate: 0.88 },
  RU: { currency: 'RUB', symbol: '₽', rate: 92 },
  UA: { currency: 'UAH', symbol: '₴', rate: 37 },
  TR: { currency: 'TRY', symbol: '₺', rate: 32 },
  // Asia Pacific
  IN: { currency: 'INR', symbol: '₹', rate: 83 },
  BD: { currency: 'BDT', symbol: '৳', rate: 110 },
  PK: { currency: 'PKR', symbol: '₨', rate: 280 },
  LK: { currency: 'LKR', symbol: 'Rs', rate: 320 },
  NP: { currency: 'NPR', symbol: 'रू', rate: 133 },
  CN: { currency: 'CNY', symbol: '¥', rate: 7.2 },
  JP: { currency: 'JPY', symbol: '¥', rate: 149 },
  KR: { currency: 'KRW', symbol: '₩', rate: 1330 },
  TW: { currency: 'TWD', symbol: 'NT$', rate: 31.5 },
  HK: { currency: 'HKD', symbol: 'HK$', rate: 7.8 },
  SG: { currency: 'SGD', symbol: 'S$', rate: 1.34 },
  MY: { currency: 'MYR', symbol: 'RM', rate: 4.7 },
  TH: { currency: 'THB', symbol: '฿', rate: 35 },
  VN: { currency: 'VND', symbol: '₫', rate: 24500 },
  ID: { currency: 'IDR', symbol: 'Rp', rate: 15800 },
  PH: { currency: 'PHP', symbol: '₱', rate: 56 },
  AU: { currency: 'AUD', symbol: 'A$', rate: 1.53 },
  NZ: { currency: 'NZD', symbol: 'NZ$', rate: 1.65 },
  // Middle East
  AE: { currency: 'AED', symbol: 'د.إ', rate: 3.67 },
  SA: { currency: 'SAR', symbol: '﷼', rate: 3.75 },
  QA: { currency: 'QAR', symbol: 'ق.ر', rate: 3.64 },
  KW: { currency: 'KWD', symbol: 'د.ك', rate: 0.31 },
  BH: { currency: 'BHD', symbol: 'BD', rate: 0.38 },
  OM: { currency: 'OMR', symbol: 'ر.ع.', rate: 0.38 },
  EG: { currency: 'EGP', symbol: 'E£', rate: 31 },
  IL: { currency: 'ILS', symbol: '₪', rate: 3.7 },
  // Africa
  ZA: { currency: 'ZAR', symbol: 'R', rate: 18.8 },
  NG: { currency: 'NGN', symbol: '₦', rate: 1100 },
  KE: { currency: 'KES', symbol: 'KSh', rate: 155 },
  GH: { currency: 'GHS', symbol: 'GH₵', rate: 12.5 },
  // South America
  BR: { currency: 'BRL', symbol: 'R$', rate: 4.95 },
  AR: { currency: 'ARS', symbol: '$', rate: 850 },
  CL: { currency: 'CLP', symbol: '$', rate: 950 },
  CO: { currency: 'COP', symbol: '$', rate: 4000 },
  PE: { currency: 'PEN', symbol: 'S/', rate: 3.73 },
};

export const getCurrencySymbol = (currency) => {
  const symbols = {
    USD: '$',
    BDT: '৳',
    EUR: '€',
    GBP: '£',
    INR: '₹',
    CAD: 'CA$',
    AUD: 'A$',
    JPY: '¥',
    CNY: '¥',
    KRW: '₩',
    SGD: 'S$',
    MYR: 'RM',
    THB: '฿',
    VND: '₫',
    IDR: 'Rp',
    PHP: '₱',
    AED: 'د.إ',
    SAR: '﷼',
    PKR: '₨',
    LKR: 'Rs',
    BRL: 'R$',
    MXN: 'MX$',
    ZAR: 'R',
    NGN: '₦',
    TRY: '₺',
    RUB: '₽',
    PLN: 'zł',
    SEK: 'kr',
    NOK: 'kr',
    DKK: 'kr',
    CHF: 'CHF',
    HKD: 'HK$',
    TWD: 'NT$',
    NZD: 'NZ$',
    ILS: '₪',
  };
  return symbols[currency] || currency || '$';
};

export { EXAM_PASS_DISCOUNT, EXAM_PASS_MONTHS };
export const EXAM_PASS_DISCOUNT_PERCENT = Math.round(EXAM_PASS_DISCOUNT * 100);

const formatAmount = (amount, currency, basePrice) =>
  chargesWholeUnits(currency || 'USD', basePrice)
    ? Number(amount).toLocaleString('en-US', { maximumFractionDigits: 0 })
    : Number(amount).toFixed(2).replace(/\.00$/, '');

/** Per-month figure for a card, e.g. "7.49" or "524". */
export const calculatePrice = (basePrice, interval, discount, currency) => {
  if (basePrice === null || basePrice === undefined) return null;
  const charge = computePlanCharge(Number(basePrice), interval, currency || 'USD', discount);
  return chargesWholeUnits(currency || 'USD', basePrice)
    ? String(charge.perMonth)
    : Number(charge.perMonth).toFixed(2).replace(/\.00$/, '');
};

/**
 * Amount collected for one checkout.
 *
 * Cards deliberately show the effective monthly rate for quarterly billing,
 * while payment providers collect all three months in one transaction. Event
 * value must always describe the latter so ad reporting and revenue agree.
 */
export const calculateCheckoutAmount = (basePrice, interval, discount, currency) => {
  if (basePrice === null || basePrice === undefined) return null;
  return computePlanCharge(Number(basePrice), interval, currency || 'USD', discount).amount;
};

/** The single charge behind the pass's per-month card price, e.g. "$22.48 paid once for 3 months". */
export const formatExamPassCharge = (plan, discount) => {
  if (!plan?.basePrice) return null;
  const amount = calculateCheckoutAmount(plan.basePrice, 'quarterly', discount, plan.currency);
  const shown = formatAmount(amount, plan.currency, plan.basePrice);
  return `${plan.currencySymbol || '$'}${shown} paid once for ${EXAM_PASS_MONTHS} months`;
};

/**
 * What a price row really charges, for the admin editor: the same numbers the
 * pricing page shows and Stripe collects, rounding included.
 */
export const describeCharges = (price, currency, symbol) => {
  if (!(Number(price) > 0)) return null;
  const code = String(currency || 'USD').toUpperCase();
  const sign = symbol || getCurrencySymbol(code);
  const show = (interval) =>
    `${sign}${formatAmount(calculateCheckoutAmount(price, interval, null, code), code, price)}`;
  return {
    monthly: show('monthly'),
    pass: show('quarterly'),
    chargeable: !UNCHARGEABLE_CURRENCIES.has(code),
  };
};

/** The line under a paid card's price; null for the Free plan. */
export const formatBillingNote = (plan, interval, discount) => {
  if (!plan?.basePrice) return null;
  return interval === 'quarterly' ? formatExamPassCharge(plan, discount) : 'Paid month to month';
};

export const promoForPlan = (discount, tier) =>
  discount?.applicable_plans?.length && !discount.applicable_plans.includes(tier) ? null : discount;

export const getPlanPriceAndMeta = ({
  plans,
  planTier,
  billingInterval,
  promoDiscount,
  currentTier,
}) => {
  const plan = Array.isArray(plans) ? plans.find((entry) => entry.tier === planTier) : undefined;
  const basePrice = plan ? plan.basePrice : 0;
  const currency = plan?.currency || 'USD';
  const discount = promoForPlan(promoDiscount, planTier);
  const displayPrice = calculatePrice(basePrice, billingInterval, discount, currency);
  const chargeAmount = calculateCheckoutAmount(basePrice, billingInterval, discount, currency);
  const tier = currentTier || 'free';
  return { plan, displayPrice, chargeAmount, currency, tier };
};

function pricingCountry(value) {
  const code = value?.trim().toUpperCase();
  if (code === 'BANGLADESH' || code === 'BGD') return 'BD';
  return /^[A-Z]{2}$/.test(code || '') ? code : null;
}

function rememberCountry(country) {
  try {
    if (country) localStorage.setItem('user_country', country);
  } catch {
    // A private browsing session can still display local prices.
  }
  return country;
}

function storedCountry() {
  try {
    return pricingCountry(localStorage.getItem('user_country'));
  } catch {
    return null;
  }
}

async function fallbackCountry() {
  for (const endpoint of ['https://ipapi.co/json/', 'https://api.country.is']) {
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(2500) });
      if (!response.ok) continue;
      const data = await response.json();
      const country = pricingCountry(data.country_code || data.country);
      if (country) return country;
    } catch {
      // Try the remaining provider if the browser blocks the lookup.
    }
  }
  return null;
}

export const detectLocation = async () => {
  const override = pricingCountry(new URLSearchParams(window.location.search).get('country'));
  if (override) return rememberCountry(override);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (['Asia/Dhaka', 'Asia/Dacca', 'Asia/Chittagong'].includes(timezone))
    return rememberCountry('BD');

  const stored = storedCountry();
  if (stored === 'BD') return stored;
  const edge = await resolveSignupCountry();
  if (edge === 'BD') return rememberCountry('BD');
  return stored || rememberCountry(edge || (await fallbackCountry()));
};

export const getUserCurrencyInfo = (countryCode) => {
  const code = (countryCode || '').trim().toUpperCase();
  return countryCurrencyMap[code] || { currency: 'USD', symbol: '$', rate: 1 };
};

/**
 * The price a country sees for a tier. Uses the same resolver as
 * create-checkout-session: a regional row applies to exactly one country, and
 * a row without a valid price falls back to the global price.
 */
export const getPriceData = (planTier, defaultPrice, defaultOldPrice, settings, userCountry) => {
  // The free tier has no positive price for the checkout resolver to select.
  if (planTier === 'free' && userCountry === 'BD') {
    return { price: 0, oldPrice: null, currency: 'BDT', symbol: '৳' };
  }
  const book = resolvePriceBook(settings?.pricing_tiers, planTier, userCountry, {
    price: defaultPrice,
    originalPrice: defaultOldPrice,
  });
  if (!book) {
    return { price: defaultPrice, oldPrice: defaultOldPrice, currency: 'USD', symbol: '$' };
  }
  return {
    price: book.price,
    oldPrice: book.originalPrice,
    currency: book.currency,
    symbol: book.symbol || getCurrencySymbol(book.currency),
  };
};
