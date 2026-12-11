import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/tierLimitsUtils', () => ({
  fetchAllTierLimits: vi.fn(async (currency) =>
    currency === 'BDT' ? { free: { free_mock_sets: 1 } } : { free: { free_mock_sets: 2 } }
  ),
}));

import {
  applyFreeMockAccess,
  getFreeMockSets,
  isFreeMockPaper,
} from '@/features/testing/mock/freeMockAccess';
import { isObjectiveTestLocked } from '@/features/testing/shared/quota/objectiveAccess';
import { groupMockSets } from '@/features/testing/mock/mockLibrary';

const paper = (id, test_type, n, access_tier = 'pro') => ({
  id,
  test_type,
  title: `IELTS ${test_type} Mock Test ${n}`,
  access_tier,
  is_official_cambridge: false,
});

describe('free mock sets', () => {
  it('opens only mock sets up to the admin number, never Cambridge papers', () => {
    expect(isFreeMockPaper(paper('a', 'reading', 2), 2)).toBe(true);
    expect(isFreeMockPaper(paper('b', 'reading', 3), 2)).toBe(false);
    expect(isFreeMockPaper(paper('c', 'reading', 9), -1)).toBe(true);
    expect(isFreeMockPaper(paper('d', 'reading', 1), 0)).toBe(false);
    expect(isFreeMockPaper({ ...paper('e', 'reading', 1), is_official_cambridge: true }, 2)).toBe(
      false
    );
    expect(isFreeMockPaper({ id: 'f', title: 'Cambridge 18 Test 1' }, -1)).toBe(false);
  });

  it('marks free mock papers Free so the existing locks open them', () => {
    const [two, three] = applyFreeMockAccess(
      [{ ...paper('r2', 'reading', 2), free_starter: false }, paper('r3', 'reading', 3)],
      2
    );
    expect(two).toMatchObject({ access_tier: 'free', free_mock: true });
    expect(three.access_tier).toBe('pro');
    const freeUser = { subscription_tier: 'free' };
    expect(isObjectiveTestLocked(two, freeUser, false)).toBe(false);
    expect(isObjectiveTestLocked(three, freeUser, false)).toBe(true);
  });

  it('makes a whole set Free on the mock library once all its papers are', () => {
    const papers = ['reading', 'listening', 'writing', 'speaking'].flatMap((type) => [
      paper(`${type}-2`, type, 2),
      paper(`${type}-3`, type, 3),
    ]);
    const sets = groupMockSets(applyFreeMockAccess(papers, 2));
    expect(sets.map((set) => [set.number, set.tier])).toEqual([
      [2, 'free'],
      [3, 'pro'],
    ]);
  });

  it("reads the learner's currency row", async () => {
    expect(await getFreeMockSets({ subscription_currency: 'BDT' })).toBe(1);
    expect(await getFreeMockSets(null)).toBe(2);
  });
});
