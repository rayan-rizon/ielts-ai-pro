import { describe, expect, it } from 'vitest';
import { localizeSpeakingNextStep } from './speakingNextStepCopy';

const ISSUES = [
  'off_topic',
  'too_short',
  'grammar',
  'no_reason',
  'no_example',
  'vocabulary',
  'pronunciation',
];
const values = { count: 1, total: 2, corrections: 3, sounds: '/θ/', basis: 'time' };
const fix = (issue) => ({
  issue,
  title: 'English title',
  body: 'English body',
  evidence: 'English evidence',
  criterion: 'fluency',
});

describe('German Speaking next step', () => {
  it.each(ISSUES)('gives %s in German with every count filled', (issue) => {
    const step = localizeSpeakingNextStep(fix(issue), 'de', values);
    expect(step.title).not.toBe('English title');
    expect(step.body).not.toBe('English body');
    expect(step.evidence).not.toMatch(/\{\w+\}|English/);
    expect(`${step.title} ${step.body}`).toMatch(/Sie|Ihr/);
  });

  it('never pairs a count of 1 with a plural verb', () => {
    const step = localizeSpeakingNextStep(fix('too_short'), 'de', values);
    expect(step.evidence).toBe('Kürzer als das Ziel: 1 von 2 Antworten.');
    expect(localizeSpeakingNextStep(fix('no_reason'), 'de', values).evidence).toBe(
      'Antworten ohne Grund: 1.'
    );
  });

  it('measures length in words when the answers were not timed', () => {
    const step = localizeSpeakingNextStep(fix('too_short'), 'de', { ...values, basis: 'words' });
    expect(step.evidence).toContain('Wortzahl');
  });

  it('names the lowest criterion in German when no single issue stands out', () => {
    const step = localizeSpeakingNextStep(
      { ...fix('general'), criterion: 'lexical' },
      'de',
      values
    );
    expect(step.title).toBe('English title');
    expect(step.evidence).toBe('Ihr Kriterium mit der niedrigsten Bewertung: Wortschatz.');
  });
});
