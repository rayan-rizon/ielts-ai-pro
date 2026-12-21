import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ select: null, rows: [] }));

vi.mock('@/lib/supabase', () => {
  const chain = {
    select: (columns) => {
      mocks.select = columns;
      return chain;
    },
    eq: () => chain,
    order: () => chain,
    limit: async () => ({ data: mocks.rows, error: null }),
  };
  return { supabase: { from: () => chain } };
});

import { fetchRecommendationSessions } from './useResultRecommendations';

const EVIDENCE_KEYS = [
  'criteriaScores',
  'finalEvaluation',
  'ai_feedbacks',
  'detailedFeedback',
  'typeStats',
  'title',
  'topic',
  'testTitle',
];

describe('fetchRecommendationSessions', () => {
  beforeEach(() => {
    mocks.select = null;
    mocks.rows = [];
  });

  it('does not download whole result documents', async () => {
    await fetchRecommendationSessions('u1');
    const columns = mocks.select.split(',').map((column) => column.trim());
    expect(columns).not.toContain('content_data');
  });

  it('selects every result field the recommendations read', async () => {
    await fetchRecommendationSessions('u1');
    EVIDENCE_KEYS.forEach((key) => expect(mocks.select).toContain(`content_data->${key}`));
  });

  it('hands the recommendations the same content_data shape they read', async () => {
    mocks.rows = [
      {
        id: 's1',
        test_type: 'reading',
        score: 6,
        passage: { title: 'Bees' },
        criteriaScores: null,
        finalEvaluation: null,
        ai_feedbacks: null,
        detailedFeedback: null,
        typeStats: { 'Matching Headings': { correct: 1, total: 6 } },
        title: 'Reading Mock 3',
        topic: null,
        testTitle: null,
      },
    ];
    const [session] = await fetchRecommendationSessions('u1');
    expect(session).toEqual({
      id: 's1',
      test_type: 'reading',
      score: 6,
      passage: { title: 'Bees' },
      content_data: {
        typeStats: { 'Matching Headings': { correct: 1, total: 6 } },
        title: 'Reading Mock 3',
      },
    });
  });

  it('reads nothing without a learner', async () => {
    await expect(fetchRecommendationSessions(null)).resolves.toEqual([]);
    expect(mocks.select).toBeNull();
  });
});
