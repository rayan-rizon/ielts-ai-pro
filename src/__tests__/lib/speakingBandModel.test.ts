import { describe, expect, it } from 'vitest';
import { checkSpeakingComparison } from '../../../supabase/functions/_shared/speakingBandModel';

const sample = 'I prefer local shops because I can walk there and buy fresh fruit.';
const notes = ['local shops', 'walk there', 'fresh fruit'].map((phrase) => ({
  phrase,
  why: 'Specific wording.',
}));

describe('Speaking Band comparison', () => {
  it('keeps a saved stronger answer and three exact highlights', () => {
    expect(checkSpeakingComparison({ sample, notes }, sample)).toEqual({ sample, notes });
  });

  it('rejects a changed saved version or a paraphrased highlight', () => {
    expect(() => checkSpeakingComparison({ sample, notes }, 'I prefer the market.')).toThrow();
    expect(() =>
      checkSpeakingComparison({
        sample,
        notes: [{ ...notes[0], phrase: 'nearby stores' }, ...notes.slice(1)],
      })
    ).toThrow();
  });
});
