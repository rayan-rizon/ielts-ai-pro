import { describe, expect, it } from 'vitest';
import { filterSpeakingTests } from './speakingFilterUtils';

const passages = [
  { id: 'started', title: 'Started', is_official_cambridge: true },
  { id: 'done', title: 'Done' },
  { id: 'fresh', title: 'Fresh' },
];
const sessions = [
  { passage_id: 'started', is_completed: false, content_data: {} },
  { passage_id: 'done', is_completed: true, content_data: {} },
];

describe('filterSpeakingTests', () => {
  it('shows the unfinished tests on the In Progress tab', () => {
    // The page's tab id is 'in-progress'.
    const shown = filterSpeakingTests(passages, sessions, 'in-progress', '');
    expect(shown.map((test) => test.id)).toEqual(['started']);
  });

  it('keeps the other tabs as they were', () => {
    expect(filterSpeakingTests(passages, sessions, 'all', '')).toHaveLength(3);
    expect(filterSpeakingTests(passages, sessions, 'cambridge', '').map((t) => t.id)).toEqual([
      'started',
    ]);
  });
});
