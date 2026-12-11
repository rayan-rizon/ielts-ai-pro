import { fetchAllTierLimits } from '@/lib/tierLimitsUtils';
import { mockSetNumber } from './mockLibrary';

/**
 * Free learners get the first N full mock sets in every skill. N is the Admin
 * setting tier_rate_limits.free_mock_sets on the Free row (0 = none, -1 = all),
 * enforced on the server by objective_private.can_start_passage for Reading
 * and Listening (migration 20261211173642_free_mock_sets). This client side
 * only stops showing those papers as locked; it grants nothing by itself.
 */
export function isFreeMockPaper(paper, freeMockSets) {
  if (!paper || paper.is_official_cambridge) return false;
  const limit = Number(freeMockSets);
  if (!Number.isFinite(limit) || limit === 0) return false;
  const number = mockSetNumber(paper.title);
  return number != null && (limit === -1 || number <= limit);
}

/**
 * Marks free mock papers as Free for the existing lock checks. `free_mock`
 * tells objective lock logic not to treat them as outside the starter window.
 */
export function applyFreeMockAccess(papers, freeMockSets) {
  if (!Array.isArray(papers)) return papers;
  return papers.map((paper) =>
    isFreeMockPaper(paper, freeMockSets)
      ? { ...paper, access_tier: 'free', free_mock: true }
      : paper
  );
}

/** The Free tier's free_mock_sets for this learner's currency, or 0 if unknown. */
export async function getFreeMockSets(user) {
  const limits = await fetchAllTierLimits(user?.subscription_currency || 'ALL');
  const value = Number(limits?.free?.free_mock_sets);
  return Number.isFinite(value) ? value : 0;
}
