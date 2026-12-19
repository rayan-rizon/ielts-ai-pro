import { describe, expect, it } from 'vitest';
import { REPORT_LANGUAGES } from '../../../../../supabase/functions/_shared/reportLanguages';
import { speakingCriterionT, speakingReportT } from './speakingReportStrings';

describe('Speaking criterion labels', () => {
  it.each(REPORT_LANGUAGES)('resolves real criterion labels in $name', ({ code }) => {
    const t = speakingReportT(code);
    for (const criterion of ['fluency', 'lexical', 'grammar', 'pronunciation']) {
      const label = speakingCriterionT(t, criterion, '');
      expect(label).toBeTruthy();
      expect(label).not.toMatch(/^criterion\w+$/);
    }
    if (code === 'en') expect(speakingCriterionT(t, 'lexical', '')).toBe('Lexical Resource');
  });
});

describe('the overall band label', () => {
  it('is one German word and keeps the other languages as they were', () => {
    expect(speakingReportT('de')('overallBand')).toBe('Gesamtband');
    expect(speakingReportT('en')('overallBand')).toBe('Overall Band');
    const bn = speakingReportT('bn');
    expect(bn('overallBand')).toBe(`${bn('ladderOverall')} ${bn('bandLabel')}`);
  });
});
