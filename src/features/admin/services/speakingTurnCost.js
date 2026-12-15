import { supabase } from '@/lib/supabase';
import { readAdminRpc } from './adminReadRpc';

/** Above this share of unpriced calls, the previous period is not a fair baseline. */
const MAX_UNPRICED_SHARE = 0.1;

export const readSpeakingTurnCost = async (days) => {
  try {
    return await readAdminRpc(supabase, 'get_speaking_turn_cost', { p_days: days });
  } catch (error) {
    // An addition to existing tiles: it must never stop the overview loading.
    console.warn('Speaking turn cost is unavailable:', error?.message);
    return null;
  }
};

const num = (value) => Number(value || 0);
const add = (a, b) => Number((num(a) + num(b)).toFixed(6));
const perUnit = (cost, count) => (num(count) > 0 ? num(cost) / num(count) : 0);

const withTurnsInAiCost = (kpis, cost) => ({
  ...kpis.aiCost,
  usd: add(kpis.aiCost.usd, cost.usd),
  prevUsd: add(kpis.aiCost.prevUsd, cost.prevUsd),
  perActiveUser: add(
    kpis.aiCost.perActiveUser,
    perUnit(cost.customerUsd, kpis.active?.value ?? kpis.active?.wau)
  ),
  speakingTurnUsd: num(cost.usd),
  speakingTurns: num(cost.turns),
  providerCalls: num(cost.providerCalls),
  unpricedCalls: num(cost.unpricedCalls),
  previousIncomplete: perUnit(cost.prevUnpricedCalls, cost.prevProviderCalls) > MAX_UNPRICED_SHARE,
});

const withTurnsInEconomics = (economics, kpis, cost) => ({
  ...economics,
  costPerCompletedTest: add(
    economics.costPerCompletedTest,
    perUnit(cost.customerUsd, economics.completedTests)
  ),
  costPerPayingUser: add(
    economics.costPerPayingUser,
    perUnit(cost.customerUsd, kpis.paying?.total)
  ),
  costCoverage: num(cost.providerCalls)
    ? Math.round(100 * (1 - perUnit(cost.unpricedCalls, cost.providerCalls)))
    : economics.costCoverage,
});

// Live Speaking turns are priced on speaking_turns, not in ai_api_usage, so the
// overview function cannot see them. Every AI cost on the page gets them here.
export const addSpeakingTurnCost = (overview, cost) => {
  const kpis = overview?.kpis;
  if (!kpis?.aiCost || !cost) return overview;
  return {
    ...overview,
    kpis: { ...kpis, aiCost: withTurnsInAiCost(kpis, cost) },
    ...(overview.economics && {
      economics: withTurnsInEconomics(overview.economics, kpis, cost),
    }),
  };
};
