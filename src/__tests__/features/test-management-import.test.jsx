import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useTestManagement } from '@/hooks/admin/useTestManagement';

const mocks = vi.hoisted(() => ({ insert: vi.fn() }));

vi.mock('@/entities', () => ({
  Passage: { list: vi.fn().mockResolvedValue({ data: [], count: 0 }) },
  Question: {},
  TestSession: {},
}));
vi.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ insert: mocks.insert }) } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  mocks.insert.mockReset();
  mocks.insert.mockReturnValue({
    select: () => ({ single: async () => ({ data: { id: 'new-passage' }, error: null }) }),
  });
});

const title = 'IELTS 10 Listening 2015 Test 1';
const makeTest = (name) => ({ passage: { title: name }, questions: [] });
const makeFile = (data) => ({ text: async () => JSON.stringify(data) });

it.each([title, `${title} (Imported)`, `${title} (Imported) (Imported) `])(
  'adds exactly one import suffix when importing a single test named %s',
  async (inputTitle) => {
    const { result } = renderHook(useTestManagement);
    await act(async () =>
      expect(await result.current.importTest(makeFile(makeTest(inputTitle)))).toBe(true)
    );

    expect(mocks.insert).toHaveBeenCalledWith({ title: `${title} (Imported)`, is_active: false });
  }
);

it('normalizes repeated import suffixes when importing a bulk export', async () => {
  const { result } = renderHook(useTestManagement);
  const tests = [makeTest(`${title} (Imported) (Imported)`), makeTest('Practice (Set A)')];
  await act(async () => expect(await result.current.importTest(makeFile({ tests }))).toBe(true));

  expect(mocks.insert.mock.calls).toEqual([
    [{ title: `${title} (Imported)`, is_active: false }],
    [{ title: 'Practice (Set A) (Imported)', is_active: false }],
  ]);
});
