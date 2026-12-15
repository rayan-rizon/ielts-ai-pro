import { describe, expect, it, vi } from 'vitest';
import { saveReadingExit } from '@/features/testing/reading/services/readingExitSave';

function fakeClient() {
  const calls = { update: null, filters: [] };
  const query = {
    update(payload) {
      calls.update = payload;
      return query;
    },
    eq(column, value) {
      calls.filters.push([column, value]);
      return query;
    },
    then(resolve) {
      resolve({ error: null });
    },
  };
  return { calls, client: { from: vi.fn(() => query) } };
}

const state = { timeRemaining: 1200, highlights: [{ id: 'h' }], notes: 'n' };
const session = { id: 's-1', content_data: { passage_id: 'p-1', test_mode: 'practice' } };

describe('leaving a Reading test', () => {
  it('writes nothing once the test is finished, so the saved result stays', async () => {
    const { calls, client } = fakeClient();
    const saveNow = vi.fn();

    await saveReadingExit({
      client,
      session,
      answers: { q: 'A' },
      state,
      isFinished: true,
      saveNow,
    });

    expect(client.from).not.toHaveBeenCalled();
    expect(saveNow).not.toHaveBeenCalled();
    expect(calls.update).toBeNull();
  });

  it('saves answers, time, highlights and notes only while the session is unfinished', async () => {
    const { calls, client } = fakeClient();
    const saveNow = vi.fn().mockResolvedValue(true);

    await saveReadingExit({
      client,
      session,
      answers: { q: 'A' },
      state,
      isFinished: false,
      saveNow,
    });

    expect(saveNow).toHaveBeenCalledOnce();
    expect(calls.update).toMatchObject({
      user_responses: { q: 'A' },
      content_data: {
        passage_id: 'p-1',
        test_mode: 'practice',
        time_remaining: 1200,
        highlights: [{ id: 'h' }],
        notes: 'n',
      },
    });
    expect(calls.filters).toEqual([
      ['id', 's-1'],
      ['is_completed', false],
    ]);
  });
});

describe('Reading page exit wiring', () => {
  it('leaves through saveReadingExit with the autosave, not a raw session update', async () => {
    const { readFileSync } = await import('node:fs');
    const page = readFileSync('src/features/testing/reading/pages/ReadingTest.jsx', 'utf8');
    const exit = page.slice(
      page.indexOf('onExit={async'),
      page.indexOf('onContinue={resetBlocker}')
    );

    expect(exit).toContain('saveReadingExit(');
    expect(exit).toContain('isFinished');
    expect(exit).toContain('saveNow');
    expect(exit).not.toContain(".from('test_sessions')");
  });
});
