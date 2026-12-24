import { describe, expect, it } from 'vitest';
import { buildSoundPractice, soundOfWord } from './pronunciationPractice';
import { buildPronunciationBreakdown } from '../hooks/usePronunciationBreakdown';
import { spokenWordChoices } from './spokenWordChoices';

const flagged = (...words) => ({
  problematicSounds: [],
  wordIssues: words.map((word) => ({ word })),
});

describe('sounds in a word', () => {
  it.each([
    ['other', 'ð'],
    ['They’re', 'ð'],
    ['think', 'θ'],
    ['something', 'θ'],
    ['very', 'v'],
    ['when', 'w'],
    ['who', null],
    ['write', null],
    ['Thailand', null],
    ['problem', null],
  ])('%s → %s', (word, sound) => expect(soundOfWord(word)).toBe(sound));
});

describe('pronunciation practice', () => {
  it('groups the unclear words by sound and keeps the rest to hear', () => {
    const practice = buildSoundPractice(flagged('other', 'problem', 'The', 'the', 'I'), 2);
    expect(practice.state).toBe('found');
    expect(practice.sounds[0]).toMatchObject({ sound: 'ð', words: ['other', 'The'] });
    expect(practice.words).toEqual(['problem']);
  });

  it('marks the common sounds that fill the room as extra, without a second “th”', () => {
    const { sounds } = buildSoundPractice(flagged('other'), 2);
    expect(sounds.map(({ sound, extra = false }) => [sound, extra])).toEqual([
      ['ð', false],
      ['v', true],
      ['w', true],
    ]);
  });

  it('tells a clear recording from one that was never checked', () => {
    expect(buildSoundPractice(null, 2)).toMatchObject({ state: 'clear', words: [] });
    expect(buildSoundPractice(null, 0).state).toBe('unchecked');
  });

  it('uses the sounds the check named when it did name some', () => {
    const { sounds } = buildSoundPractice({ problematicSounds: ['/v/'], wordIssues: [] }, 1);
    expect(sounds[0]).toMatchObject({ sound: 'v', words: [] });
  });

  it('shows the learner’s own words for a named sound', () => {
    const breakdown = buildPronunciationBreakdown({
      1: [{ problematicSounds: ['/θ/'], soundWords: [{ sound: '/θ/', words: ['think'] }] }],
      3: [
        { problematicSounds: ['/θ/'], soundWords: [{ sound: '/θ/', words: ['think', 'month'] }] },
      ],
    });
    expect(buildSoundPractice(breakdown, 2).sounds[0].words).toEqual(['think', 'month']);
  });
});

describe('everyday words to swap', () => {
  const answers = [{ text: 'It was a good, good trip. I think it is very good.' }];

  it('counts words really said, most used first', () => {
    expect(spokenWordChoices(answers)[0]).toMatchObject({ original: 'good', count: 3 });
    expect(spokenWordChoices([{ text: 'We hiked through goodwill.' }])).toEqual([]);
  });

  it('leaves out words the marker already changed', () => {
    const words = spokenWordChoices(answers, [{ original: 'very good' }]);
    expect(words.map(({ original }) => original)).toEqual(['think']);
  });
});
