import { describe, expect, it } from 'vitest';

import { buildListeningTraps } from '@/features/testing/listening/components/ListeningTest/utils/listeningTraps';
import { buildSectionReviewEvidence } from '@/features/testing/listening/components/ListeningTest/utils/catalogListeningEvidence';
import { serializeListeningSections } from '@/components/admin/tests/creation/listeningEditorSerialization';
import {
  PRACTICE_LISTENING_KEEP,
  withoutSolutions,
} from '../../../supabase/functions/_shared/objective-scoring/paired.js';

const trap = {
  clip: [10, 20],
  answerPhrase: 'we moved it to Friday',
  trapPhrase: 'It was on Monday',
  evidence: 'Monday was the old day.',
};
const section = {
  title: 'Part 1',
  audio_url: 'https://media.example.com/a-test-without-built-in-traps.mp3',
  srt_content:
    '1\n00:00:10,000 --> 00:00:14,000\nMAN: It was on Monday.\n\n2\n00:00:15,000 --> 00:00:20,000\nWOMAN: Then we moved it to Friday.',
  explanation_data: { traps: { 1: trap } },
};

describe('traps stored with a listening test', () => {
  it('shows a stored trap once its question is scored', () => {
    const traps = buildListeningTraps({
      testId: 'new-mock',
      sections: [section],
      correctAnswersMap: {
        a: { questionNumber: '1', userAnswer: 'Monday', correctAnswer: 'Friday', isCorrect: false },
      },
    });
    expect(traps).toEqual([expect.objectContaining({ ...trap, number: 1, status: 'fell' })]);
  });

  it('drops a stored trap that the audioscript does not support', () => {
    const traps = {
      1: { ...trap, trapPhrase: 'It was on Sunday' },
      2: { ...trap, clip: [16, 20] },
    };
    expect(
      buildSectionReviewEvidence('new-mock', { ...section, explanation_data: { traps } })
    ).toEqual({});
  });

  it('ignores a malformed stored trap instead of breaking the review', () => {
    const traps = { 1: null, 2: { trapPhrase: 'It was on Monday' }, 3: { ...trap, clip: null } };
    expect(
      buildSectionReviewEvidence('new-mock', { ...section, explanation_data: { traps } })
    ).toEqual({});
  });

  it('keeps stored traps when an admin saves the test', () => {
    const [saved] = serializeListeningSections([{ ...section, groups: [] }]);
    expect(saved.explanation_data).toEqual(section.explanation_data);
    const [plain] = serializeListeningSections([{ title: 'Part 1', groups: [] }]);
    expect(plain).not.toHaveProperty('explanation_data');
  });

  it('never sends stored traps with an unfinished test', () => {
    const live = { testData: { content: [section] } };
    expect(JSON.stringify(withoutSolutions(live))).not.toContain('trapPhrase');
    const practice = withoutSolutions(live, PRACTICE_LISTENING_KEEP);
    expect(JSON.stringify(practice)).not.toContain('trapPhrase');
    expect(practice.testData.content[0].srt_content).toBe(section.srt_content);
  });
});
