import { describe, expect, it, vi } from 'vitest';
import { handleSpeakingReportAssist } from '../../../supabase/functions/_shared/speakingReportAssist';

const sessionId = '20000000-0000-0000-0000-000000000001';
const request = { sessionId, operation: 'translate', language: 'bn' };
const finalEvaluation = {
  generatedAt: '2026-11-29T00:00:00Z',
  evaluationVersion: 'test',
  feedback: 'Develop each answer.',
};

function fixture({ own = true, includedLanguage = 'en' } = {}) {
  const filters: Record<string, unknown> = {};
  const rows: Record<string, unknown> = {
    users: { id: 'profile-1' },
    test_sessions: own ? { content_data: { finalEvaluation } } : null,
  };
  const db = {
    from(table: string) {
      const query = {
        select: () => query,
        eq(key: string, value: unknown) {
          filters[`${table}.${key}`] = value;
          return query;
        },
        maybeSingle: async () => ({ data: rows[table] ?? null }),
        upsert: async () => ({}),
      };
      return query;
    },
    rpc: vi.fn(async () => ({ data: includedLanguage })),
  };
  const reserve = vi.fn(async () => ({ allowed: true, reservationId: 'reservation-1' }));
  const finalize = vi.fn(async () => true);
  const generate = vi.fn(async ({ validate }) => {
    const parsed = { items: { t0: 'উত্তরগুলো আরও বিস্তারিত করুন।' } };
    if (!validate(parsed)) throw new Error('fixture translation did not pass validation');
    return {
      parsed,
      model: 'test',
      provider: 'openrouter' as const,
      usage: {
        tokensUsed: 1,
        estimatedProviderCostUsd: 0,
        promptTokens: 1,
        cachedPromptTokens: 0,
        outputTokens: 0,
      },
    };
  });
  return { filters, db, credits: { reserve, finalize }, generate, allow: async () => true };
}

describe('Speaking report assist', () => {
  it('looks up only the authenticated learner’s saved reports', async () => {
    const deps = fixture({ own: false });
    const reply = await handleSpeakingReportAssist(request, 'auth-1', deps);
    expect(reply.status).toBe(404);
    expect(deps.filters['test_sessions.user_id']).toBe('profile-1');
    expect(deps.filters['test_sessions.evaluation_status']).toBe('complete');
    expect(deps.generate).not.toHaveBeenCalled();
    expect(deps.credits.reserve).not.toHaveBeenCalled();
  });

  it('keeps an untranslated report in English without assigning or spending credits', async () => {
    const deps = fixture({ includedLanguage: 'bn' });
    const reply = await handleSpeakingReportAssist(
      { ...request, cachedOnly: true, useCredit: true },
      'auth-1',
      deps
    );
    expect(reply).toMatchObject({ status: 200, body: { data: { translations: null } } });
    expect(deps.db.rpc).not.toHaveBeenCalled();
    expect(deps.credits.reserve).not.toHaveBeenCalled();
    expect(deps.generate).not.toHaveBeenCalled();
  });

  it('quotes a new language before reserving any credits', async () => {
    const deps = fixture();
    const reply = await handleSpeakingReportAssist(request, 'auth-1', deps);
    expect(reply).toMatchObject({
      status: 402,
      body: { code: 'credit_required', creditCost: 0.15 },
    });
    expect(deps.credits.reserve).not.toHaveBeenCalled();
    expect(deps.generate).not.toHaveBeenCalled();
  });

  it('records successful included and paid translations as zero and 15 hundredths', async () => {
    for (const [includedLanguage, useCredit, expected] of [
      ['bn', false, 0],
      ['en', true, 15],
    ] as const) {
      const deps = fixture({ includedLanguage });
      const reply = await handleSpeakingReportAssist({ ...request, useCredit }, 'auth-1', deps);
      expect(reply.status).toBe(200);
      expect(deps.credits.reserve).toHaveBeenCalledWith(
        'auth-1',
        expect.stringContaining(sessionId),
        expect.objectContaining({ speakingCreditHundredths: expected })
      );
      expect(deps.credits.finalize).toHaveBeenCalledWith('reservation-1', true, expect.any(Object));
    }
  });
});
