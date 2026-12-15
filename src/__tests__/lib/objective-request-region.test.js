import { beforeEach, describe, expect, it, vi } from 'vitest';

// objective-tests makes several database calls per request. Run near the
// database (us-east-2) it answered in ~500 ms instead of ~1,270 ms. The region
// goes in the query string: an x-region header would fail the CORS preflight.
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/lib/csrf', () => ({ getSupabaseFunctionHeaders: () => ({ 'X-CSRF-Token': 't' }) }));

import { objectiveRequest } from '@/features/testing/shared/services/objectiveTests';

describe('objective-tests requests', () => {
  beforeEach(() => {
    invoke.mockReset();
    invoke.mockResolvedValue({ data: { revision: 1 }, error: null });
  });

  it('run next to the database through the query string', async () => {
    await objectiveRequest('load', { sessionId: 's1' });
    const [name, options] = invoke.mock.calls[0];
    expect(name).toBe('objective-tests?forceFunctionRegion=us-east-2');
    expect(options.region).toBeUndefined();
    expect(options.headers).not.toHaveProperty('x-region');
  });
});
