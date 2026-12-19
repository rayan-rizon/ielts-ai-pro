import { describe, expect, it } from 'vitest';
import { translatorPrompt } from '../../../supabase/functions/_shared/writingReportAssist';
import { REPORT_LANGUAGES } from '../../../supabase/functions/_shared/reportLanguages';

describe('per-language translator style', () => {
  it('only German carries a style note', () => {
    const withNotes = REPORT_LANGUAGES.filter((l) => l.styleNote).map((l) => l.code);
    expect(withNotes).toEqual(['de']);
  });

  it.each(REPORT_LANGUAGES.filter((l) => l.code !== 'de'))(
    'leaves the $code prompt exactly as before',
    (language) => {
      for (const skill of ['writing', 'speaking']) {
        const prompt = translatorPrompt(language.englishName, skill, language.styleNote);
        expect(prompt).toBe(translatorPrompt(language.englishName, skill));
        expect(prompt.split('\n').at(-1)).toBe(
          '- Do not add, remove or explain anything. No markdown.'
        );
      }
    }
  );

  it('adds the German note as the last rule', () => {
    const de = REPORT_LANGUAGES.find((l) => l.code === 'de')!;
    const prompt = translatorPrompt(de.englishName, 'writing', de.styleNote);
    expect(prompt.split('\n').at(-1)).toBe(`- ${de.styleNote}`);
    expect(prompt).toContain('„…“');
  });
});
