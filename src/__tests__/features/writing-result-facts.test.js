import { describe, expect, it } from 'vitest';
import { lastBandIn, reportDate, timeUsed } from '@/features/testing/writing/report/resultFacts';
import { bandReason } from '@/features/testing/writing/report/reportViewModel';

describe('timeUsed', () => {
  it('reads as minutes and seconds', () => {
    expect(timeUsed(2292)).toBe('38:12');
    expect(timeUsed(3600)).toBe('60:00');
  });

  it('is left out for a pasted answer or a missing time', () => {
    expect(timeUsed(8)).toBeNull();
    expect(timeUsed(null)).toBeNull();
    expect(timeUsed(undefined)).toBeNull();
  });
});

describe('reportDate', () => {
  it('writes day, short month and year', () => {
    expect(reportDate('2026-11-27T12:00:00Z', 'en')).toBe('27 Nov 2026');
  });

  it('keeps the ordinary calendar in Persian', () => {
    expect(reportDate('2026-11-27T12:00:00Z', 'fa')).toMatch(/۲۰۲۶/);
  });

  it('is empty when the date is unknown', () => {
    expect(reportDate(undefined, 'en')).toBe('');
    expect(reportDate('not a date', 'en')).toBe('');
  });
});

describe('lastBandIn', () => {
  const rows = [
    { evaluated_at: '2026-11-20T00:00:00Z', task1: 7, task2: null },
    { evaluated_at: '2026-11-18T00:00:00Z', task1: null, task2: 6.5 },
  ];

  it('takes the newest earlier attempt that marked the same task', () => {
    expect(lastBandIn(rows, 'Task 2')).toEqual({ band: 6.5, at: '2026-11-18T00:00:00Z' });
    expect(lastBandIn(rows, 'Task 1')).toEqual({ band: 7, at: '2026-11-20T00:00:00Z' });
  });

  it('finds nothing for a first essay', () => {
    expect(lastBandIn([], 'Task 2')).toBeNull();
  });
});

describe('why the learner got the band', () => {
  // Saved by the live marker, which cuts a long explanation.
  const cut = {
    summary:
      'Varied vocabulary and a firm opinion are let down by a very short answer that has no opening paragraph and leaves one side thinly developed...',
    strengths: [
      'The last paragraph says that “online lessons suit most adult learners.',
      'Each reason sits in its own part of the essay.',
    ],
    weaknesses: ['The answer is shorter than the 250-word minimum.'],
  };

  it('never stops mid-sentence: it gives the marker’s complete points instead', () => {
    expect(bandReason({ summary: 'A clear opinion.' })).toBe('A clear opinion.');
    expect(bandReason(cut)).toBe(
      'Each reason sits in its own part of the essay. The answer is shorter than the 250-word minimum.'
    );
  });

  it('judges by the saved English text when the report is translated', () => {
    const translated = {
      summary: 'অনুবাদ করা অসম্পূর্ণ বাক্য',
      strengths: ['প্রথম।', 'দ্বিতীয় শক্তি।'],
      weaknesses: ['দুর্বলতা।'],
    };
    expect(bandReason(cut, translated)).toBe('দ্বিতীয় শক্তি। দুর্বলতা।');
  });

  it('says nothing when no complete point was saved', () => {
    expect(bandReason({ ...cut, strengths: [], weaknesses: [] })).toBe('');
  });
});
