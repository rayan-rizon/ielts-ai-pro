import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ calls: [], sessions: [], order: [] }));

// A chainable stand-in for the PostgREST builder: records what each table read
// asked for and resolves with the rows set for that table.
const builder = (table) => {
  const call = { table, select: null };
  mocks.calls.push(call);
  const rows = () => {
    if (table === 'passages') {
      return {
        data: [{ id: 'p1', total_questions: 3, duration_minutes: 14, access_tier: 'free' }],
        count: 1,
        error: null,
      };
    }
    return { data: mocks.sessions, error: null };
  };
  const chain = {
    select: (columns) => {
      call.select = columns;
      return chain;
    },
    eq: () => chain,
    in: () => chain,
    order: () => chain,
    range: () => chain,
    then: (resolve, reject) => {
      mocks.order.push(`${table}:end`);
      return Promise.resolve(rows()).then(resolve, reject);
    },
  };
  return chain;
};

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table) => {
      mocks.order.push(`${table}:start`);
      return builder(table);
    },
    rpc: (name) => {
      mocks.order.push(`${name}:start`);
      return Promise.resolve({ data: [{ passage_id: 'p1', taken_count: 9 }], error: null });
    },
  },
}));
vi.mock('@/features/testing/mock/freeMockAccess', () => ({
  getFreeMockSets: async () => 2,
  applyFreeMockAccess: (rows) => rows,
}));

import { fetchWritingData } from './writingDataService';

describe('fetchWritingData', () => {
  beforeEach(() => {
    mocks.calls.length = 0;
    mocks.order.length = 0;
    mocks.sessions = [{ id: 's1', passage_id: 'p1', is_completed: true, score: 6 }];
  });

  it('asks for the taken counts alongside the passage list', async () => {
    await fetchWritingData({ id: 'u1' });
    const countsStart = mocks.order.indexOf('get_test_taken_counts:start');
    const passagesEnd = mocks.order.indexOf('passages:end');
    expect(countsStart).toBeGreaterThan(-1);
    expect(countsStart).toBeLessThan(passagesEnd);
  });

  it('still returns the counts, sessions and passage meta', async () => {
    const data = await fetchWritingData({ id: 'u1' });
    expect(data.testCounts).toEqual({ p1: 9 });
    expect(data.sessions).toEqual([{ id: 's1', passage_id: 'p1', is_completed: true, score: 6 }]);
    expect(data.durations).toEqual({ p1: 14 });
    expect(data.passages.map((p) => p.id)).toEqual(['p1']);
  });
});
