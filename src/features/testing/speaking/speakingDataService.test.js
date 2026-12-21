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

import { fetchSpeakingData } from './speakingDataService';
import { computeSpeakingProgress } from './SpeakingGrid';
import { resolveSpeakingAttemptState } from './speakingCardHelpers';

const user = { id: 'u1' };

describe('fetchSpeakingData', () => {
  beforeEach(() => {
    mocks.calls.length = 0;
    mocks.order.length = 0;
    mocks.sessions = [];
  });

  it('reads only the progress fields of past sessions, not whole answers and transcripts', async () => {
    await fetchSpeakingData(user);
    const sessionRead = mocks.calls.find((call) => call.table === 'test_sessions');
    const columns = sessionRead.select.split(',').map((column) => column.trim());
    expect(columns).not.toContain('answers');
    expect(columns).not.toContain('content_data');
  });

  it('keeps what the cards need to show a resumable v2 attempt', async () => {
    mocks.sessions = [
      {
        id: 's2',
        passage_id: 'p1',
        is_completed: false,
        score: null,
        created_at: '2026-12-20T10:00:00Z',
        current_part: 2,
        speaking_version: 'v2',
        v2_status: 'active',
        v2_resume_expires_at: '2999-01-01T00:00:00Z',
        v2_expires_at: null,
        v2_question_count: 4,
        current_question_index: 1,
      },
      { id: 's1', passage_id: 'p1', is_completed: true, score: 6.5, created_at: '2026-12-01' },
    ];
    const { sessions } = await fetchSpeakingData(user);
    expect(sessions).toHaveLength(1);
    const [latest] = sessions;
    expect(latest).toMatchObject({ id: 's2', passage_id: 'p1', is_completed: false });
    expect(resolveSpeakingAttemptState(latest)).toMatchObject({ isResuming: true });
    // Part 2, second of four questions: (1 + 2/4) / 3 of the test.
    expect(computeSpeakingProgress(latest, { total_questions: 3 }, 3)).toBe(50);
  });

  it('marks an expired v2 attempt as needing a restart', async () => {
    mocks.sessions = [
      {
        id: 's3',
        passage_id: 'p1',
        is_completed: false,
        created_at: '2026-12-20',
        speaking_version: 'v2',
        v2_status: 'expired',
      },
    ];
    const { sessions } = await fetchSpeakingData(user);
    expect(resolveSpeakingAttemptState(sessions[0])).toMatchObject({ needsRestart: true });
  });

  it('asks for the taken counts alongside the passage list', async () => {
    await fetchSpeakingData(user);
    const countsStart = mocks.order.indexOf('get_test_taken_counts:start');
    const passagesEnd = mocks.order.indexOf('passages:end');
    expect(countsStart).toBeGreaterThan(-1);
    expect(countsStart).toBeLessThan(passagesEnd);
  });
});
