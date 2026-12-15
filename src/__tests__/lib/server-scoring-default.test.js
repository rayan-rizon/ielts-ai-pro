import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: vi.fn() } } }));

import { serverScoringEnabled } from '@/features/testing/shared/services/objectiveTests';

describe('server scoring switch', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('grades Reading and Listening on the server when no build setting is given', () => {
    vi.stubEnv('VITE_SERVER_SCORING_ENABLED', undefined);
    expect(serverScoringEnabled()).toBe(true);
  });

  it('keeps server grading on when the build setting says true', () => {
    vi.stubEnv('VITE_SERVER_SCORING_ENABLED', 'true');
    expect(serverScoringEnabled()).toBe(true);
  });

  it('falls back to browser grading only when the build setting says false', () => {
    vi.stubEnv('VITE_SERVER_SCORING_ENABLED', 'false');
    expect(serverScoringEnabled()).toBe(false);
  });
});
