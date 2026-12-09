import { toStripeAmount, fromStripeAmount, UNCHARGEABLE_CURRENCIES } from './planPricing.ts';
export interface InstitutionPriceRule {
  id: string;
  institution_id: string | null;
  kind: 'default' | 'bulk' | 'override' | 'package';
  tier: string;
  months: number;
  currency: string;
  quantity: number;
  amount: number;
  enabled: boolean;
}
// Mirrors institution_private.bonus_seats(), which is authoritative when an order is prepared.
export const INSTITUTION_BONUS_TIERS = [
  { min: 100, seats: 10 },
  { min: 50, seats: 5 },
] as const;

export function institutionBonusSeats(quantity: number, pricingKind: string) {
  if (pricingKind === 'package') return 0;
  return INSTITUTION_BONUS_TIERS.find((tier) => quantity >= tier.min)?.seats ?? 0;
}

type Institution = { id: string; currency: string };
// Every rule that may price this plan, term and currency for this institution, at any quantity.
type PriceBook = { rules: InstitutionPriceRule[]; currency: string };

const RULE_RANK = { package: 4, override: 3, bulk: 2, default: 1 };

export function quoteInstitutionSeats(
  rules: InstitutionPriceRule[],
  institution: Institution,
  tier: string,
  months: number,
  quantity: number
) {
  assertSeatRequest(tier, months, quantity);
  const book = priceBook(rules, institution, tier, months);
  const quote = { tier, months, ...priceSeats(book, quantity) };
  return { ...quote, next_offer: nextOffer(book, quote) };
}

function assertSeatRequest(tier: string, months: number, quantity: number) {
  const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= 10000;
  if (!['pro', 'premium'].includes(tier) || ![1, 3].includes(months) || !validQuantity)
    throw new Error('Choose Pro/Premium, 1 or 3 months, and 1–10,000 seats');
}

function priceBook(
  rules: InstitutionPriceRule[],
  institution: Institution,
  tier: string,
  months: number
): PriceBook {
  const currency = institution.currency.toUpperCase();
  if (unchargeable(currency)) throw new Error('Currency unavailable for Stripe payments');
  const applies = (r: InstitutionPriceRule) =>
    r.enabled &&
    r.tier === tier &&
    Number(r.months) === months &&
    r.currency.toUpperCase() === currency &&
    (r.institution_id === null || r.institution_id === institution.id);
  return { rules: rules.filter(applies), currency };
}

function coversQuantity(rule: InstitutionPriceRule, quantity: number) {
  if (rule.kind === 'package') return Number(rule.quantity) === quantity;
  if (rule.kind === 'bulk') return Number(rule.quantity) <= quantity;
  return true;
}

function bestRule(book: PriceBook, quantity: number) {
  const rule = book.rules
    .filter((r) => coversQuantity(r, quantity))
    .sort(
      (a, b) => RULE_RANK[b.kind] - RULE_RANK[a.kind] || Number(b.quantity) - Number(a.quantity)
    )[0];
  if (!rule || !(Number(rule.amount) > 0))
    throw new Error('No institution price is configured for this plan and currency');
  return rule;
}

// Rounds to cents before converting, so a 9.995 rate is charged as 10.00 per seat.
function unitMinor(rule: InstitutionPriceRule, currency: string) {
  return toStripeAmount(Math.round(Number(rule.amount) * 100 + 1e-8) / 100, currency);
}

function priceSeats(book: PriceBook, quantity: number) {
  const { currency } = book;
  const rule = bestRule(book, quantity);
  const isPackage = rule.kind === 'package';
  const ruleMinor = unitMinor(rule, currency);
  const amountMinor = isPackage ? ruleMinor : ruleMinor * quantity;
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error('Invalid price');
  const standard = book.rules.find((r) => r.kind === 'default');
  const bonusSeats = institutionBonusSeats(quantity, rule.kind);
  return {
    quantity,
    currency,
    amount_minor: amountMinor,
    total: fromStripeAmount(amountMinor, currency),
    rule_id: rule.id,
    pricing_kind: rule.kind,
    unit_amount: isPackage ? null : fromStripeAmount(ruleMinor, currency),
    standard_unit_amount: standard
      ? fromStripeAmount(unitMinor(standard, currency), currency)
      : null,
    bonus_seats: bonusSeats,
    total_seats: quantity + bonusSeats,
  };
}

// The smallest larger order that lowers the seat rate or adds bonus seats, so owners can see it.
function nextOffer(book: PriceBook, quote: ReturnType<typeof priceSeats>) {
  if (quote.pricing_kind === 'package' || quote.pricing_kind === 'override') return null;
  const thresholds = [
    ...INSTITUTION_BONUS_TIERS.map((bonus) => bonus.min),
    ...book.rules.filter((r) => r.kind === 'bulk').map((r) => Number(r.quantity)),
  ].filter((seats) => seats > quote.quantity && seats <= 10000);
  if (!thresholds.length) return null;
  const next = priceSeats(book, Math.min(...thresholds));
  return { quantity: next.quantity, unit_amount: next.unit_amount, bonus_seats: next.bonus_seats };
}

function unchargeable(currency: string) {
  return !/^[A-Z]{3}$/.test(currency) || UNCHARGEABLE_CURRENCIES.has(currency);
}
