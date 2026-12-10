import { describe, expect, it, vi } from 'vitest';
import { isMockPaper, onlyMocks } from '@/features/testing/mock/mockLibrary';
import { officialFirstNewest } from '@/features/testing/shared/utils/libraryOrder';

describe('mock library', () => {
  it('lists only original papers named as mock tests', () => {
    const paper = { title: 'IELTS Speaking Mock Test 1', test_type: 'speaking' };
    expect(isMockPaper(paper)).toBe(true);
    expect(isMockPaper({ ...paper, title: 'IELTS Speaking Practice Test 1' })).toBe(false);
    expect(isMockPaper({ ...paper, is_official_cambridge: true })).toBe(false);
    expect(isMockPaper({ ...paper, test_type: 'general' })).toBe(false);
  });

  it('narrows a query with the same rule', () => {
    const query = { eq: vi.fn(() => query), ilike: vi.fn(() => query) };
    onlyMocks(query);
    expect(query.eq).toHaveBeenCalledWith('is_official_cambridge', false);
    expect(query.ilike).toHaveBeenCalledWith('title', '%mock test%');
  });
});

describe('library order', () => {
  it('puts Cambridge papers first and mocks last, each newest first', () => {
    const tests = [
      { id: 'mock-new', is_official_cambridge: false, created_at: '2026-12-05' },
      { id: 'cam-old', is_official_cambridge: true, created_at: '2025-01-01' },
      { id: 'mock-old', is_official_cambridge: false, created_at: '2026-12-02' },
      { id: 'cam-new', is_official_cambridge: true, created_at: '2025-06-01' },
    ];
    expect(tests.sort(officialFirstNewest).map((t) => t.id)).toEqual([
      'cam-new',
      'cam-old',
      'mock-new',
      'mock-old',
    ]);
  });
});

describe('mock sets', () => {
  it('groups papers by set number with a tier per set', async () => {
    const { groupMockSets, mockSetNumber } = await import('@/features/testing/mock/mockLibrary');
    expect(mockSetNumber('IELTS Reading Mock Test 12')).toBe(12);
    expect(mockSetNumber('IELTS Speaking Practice Test 1')).toBeNull();
    const sets = groupMockSets([
      { id: 'r2', title: 'IELTS Reading Mock Test 2', test_type: 'reading', access_tier: 'pro' },
      {
        id: 'l1',
        title: 'IELTS Listening Mock Test 1',
        test_type: 'listening',
        access_tier: 'free',
      },
      { id: 'w1', title: 'IELTS Writing Mock Test 1', test_type: 'writing', access_tier: 'free' },
      { id: 'c1', title: 'Cambridge 18 Test 1', test_type: 'reading', is_official_cambridge: true },
    ]);
    expect(sets.map((s) => [s.title, s.tier, Object.keys(s.modules).sort()])).toEqual([
      ['IELTS Mock Test 1', 'free', ['listening', 'writing']],
      ['IELTS Mock Test 2', 'pro', ['reading']],
    ]);
  });
});
