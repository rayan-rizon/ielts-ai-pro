import { afterEach, describe, expect, it, vi } from 'vitest';
import { assessPronunciationWithAzure } from '../../../supabase/functions/_shared/azurePronunciation';

const PARAMS = {
  endpoint: 'https://westeurope.stt.speech.microsoft.com',
  apiKey: 'test-key',
  wavBase64: btoa('sound'),
  transcript: 'I think my car is very fast',
  durationMs: 18_000,
};

const word = (Word: string, AccuracyScore: number, Phonemes: Array<[string, number]> = []) => ({
  Word,
  AccuracyScore,
  Phonemes: Phonemes.map(([Phoneme, score]) => ({ Phoneme, AccuracyScore: score })),
});
const answer = (scores: object, Words: object[]) =>
  Response.json({
    NBest: [{ AccuracyScore: 90, FluencyScore: 90, PronScore: 90, ...scores, Words }],
  });

function stubAzure(reply: () => Response) {
  const fetchMock = vi.fn(async (_url: string) => reply());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('the pronunciation check', () => {
  it('checks once, as American English, and names the unclear sounds', async () => {
    const fetchMock = stubAzure(() =>
      answer({ ProsodyScore: 70 }, [
        word('think', 60, [
          ['th', 20],
          ['ax', 10],
        ]),
        word('fast', 98, [['f', 97]]),
      ])
    );
    const result = await assessPronunciationWithAzure(PARAMS);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toContain('language=en-US');
    expect(result.problematicSounds).toEqual(['/θ/']);
    expect(result.soundWords).toEqual([{ sound: '/θ/', words: ['think'] }]);
    expect(result.wordLevelFeedback.map((item) => item.word)).toEqual(['think']);
    expect(result.providerScores).toMatchObject({ prosody: 70 });
  });

  it('accepts a silent “r” but not a missing one before a vowel', async () => {
    stubAzure(() =>
      answer({}, [
        word('car', 80, [
          ['k', 95],
          ['aa', 90],
          ['r', 5],
        ]),
        word('red', 80, [
          ['r', 5],
          ['eh', 95],
          ['d', 95],
        ]),
      ])
    );
    const result = await assessPronunciationWithAzure(PARAMS);
    expect(result.soundWords).toEqual([{ sound: '/r/', words: ['red'] }]);
  });

  it('never lowers the band for a rhythm check that failed', async () => {
    stubAzure(() => answer({ PronScore: 55, ProsodyScore: 0 }, []));
    const result = await assessPronunciationWithAzure(PARAMS);
    expect(result.pronunciationScore).toBe(8);
    expect(result.providerScores).not.toHaveProperty('prosody');
  });

  it('reports a check that Azure refused', async () => {
    stubAzure(() => new Response('busy', { status: 503 }));
    await expect(assessPronunciationWithAzure(PARAMS)).rejects.toThrow('failed (503)');
  });
});
