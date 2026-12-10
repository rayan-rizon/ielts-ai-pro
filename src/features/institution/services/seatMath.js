import { INSTITUTION_BONUS_TIERS } from '../../../../supabase/functions/_shared/institutionPricing.ts';

export const MAX_SEATS = 10000;

// Free seats the price book adds at this order size (50 → 5, 100 → 10).
export const bonusFor = (quantity) =>
  INSTITUTION_BONUS_TIERS.find((t) => quantity >= t.min)?.seats ?? 0;

export const clampSeats = (value) =>
  Math.min(MAX_SEATS, Math.max(1, Math.round(Number(value) || 1)));
