import { describe, expect, it } from 'vitest';
import {
  bandInReach,
  bandText,
  buildScoreRows,
  buildStairs,
  idsToRaise,
  nextBand,
  pairScale,
} from '@/features/testing/report-desk/deskModel';
import {
  DESK_STRINGS,
  dayNames,
  deskT,
  spokenTime,
} from '@/features/testing/report-desk/deskStrings';
import {
  buildSheet,
  openingParagraph,
  paragraphWith,
  wordsToUse,
} from '@/features/testing/writing/report/desk/writingDeskModel';

import {
  buildChartCheck,
  restoreOuterQuotes,
} from '@/features/testing/writing/utils/writingReportModel';
import { currentWeek } from '@/features/testing/speaking/utils/speakingReportPractice';
import { reportDate } from '@/features/testing/writing/report/resultFacts';
import { buildSpeakingReportSummary } from '@/features/testing/speaking/utils/speakingReportSummary';
import {
  compactDevelopmentArea,
  withTipSkills,
} from '@/features/testing/speaking/utils/speakingReportHelpers';
import { lengthStatus } from '@/features/testing/speaking/utils/speakingReportInsights';
import { buildFixes } from '@/features/testing/speaking/utils/speakingDeskModel';

const placeholders = (text) => (text.match(/\{\w+\}/g) || []).sort();

describe('desk strings', () => {
  it.each(Object.keys(DESK_STRINGS))('%s has every key with the same placeholders', (language) => {
    const strings = DESK_STRINGS[language];
    expect(Object.keys(strings)).toEqual(Object.keys(DESK_STRINGS.en));
    Object.entries(DESK_STRINGS.en).forEach(([key, english]) => {
      expect(strings[key].trim(), key).not.toBe('');
      expect(placeholders(strings[key]), key).toEqual(placeholders(english));
    });
  });

  it('names practice days in English', () => {
    expect(dayNames('2026-12-24')).toEqual({ short: 'Thu', full: 'Thursday 24 December' });
  });

  it('writes Uzbek dates without help from the browser', () => {
    expect(reportDate('2026-11-26T12:00:00', 'uz')).toBe('26-noy, 2026');
  });

  it('marks Urdu and Persian as right to left and falls back to the shared strings', () => {
    expect([deskT('ur').rtl, deskT('fa').rtl, deskT('bn').rtl]).toEqual([true, true, false]);
    expect(deskT('de')('groupGrammar')).toBe('Grammatik und Rechtschreibung');
  });

  it('writes short times in seconds and long ones as minutes', () => {
    expect(spokenTime(deskT('en'), 35_000)).toBe('35 sec');
    expect(spokenTime(deskT('en'), 90_000)).toBe('1:30');
  });
});

describe('desk scores', () => {
  it('never turns a missing or zero score into a band', () => {
    expect([bandText(null), bandText(undefined), bandText(0), bandText(6)]).toEqual([
      '–',
      '–',
      '–',
      '6.0',
    ]);
    const [row] = buildScoreRows([{ id: 'a', score: null }], { target: 7, raise: ['a'] });
    expect(row).toMatchObject({ score: null, arc: 0, gapArc: 0 });
  });

  it('steps up half a band and stops at band 9', () => {
    expect(nextBand(6.5, 8)).toBe(7);
    expect(nextBand(9, null)).toBeNull();
  });

  it('draws a drop since last time as a lower step', () => {
    const steps = buildStairs({ previous: 6, score: 5.5, target: 7 });
    const height = Object.fromEntries(steps.map((step) => [step.kind, step.height]));
    expect(height.now).toBeLessThan(height.last);
    expect(height.target).toBeGreaterThan(height.now);
    expect(buildStairs({ previous: 6, score: null, target: 7 })).toEqual([]);
  });

  it('raises the lowest scores, or the marker’s pick when all are level', () => {
    const rows = (...scores) => scores.map((score, index) => ({ id: `s${index}`, score }));
    expect(idsToRaise(rows(6, 5.5, 5.5, null))).toEqual(['s1', 's2']);
    expect(idsToRaise(rows(6, 6), 's1')).toEqual(['s1']);
    expect(idsToRaise(rows(6, 6))).toEqual([]);
  });

  it('puts both tasks on one scale', () => {
    const { ticks, at } = pairScale([5.5, 8]);
    expect(ticks).toEqual([5, 6, 7, 8]);
    expect([at(5), at(8)]).toEqual([0, 100]);
  });
});

describe('writing desk', () => {
  const essayMap = [
    { index: 0, role: 'intro', words: 4 },
    { index: 1, role: 'body', words: 3 },
  ];
  const marked = {
    0: [
      { text: 'People ', n: null },
      { text: 'goes', n: 1 },
      { text: ' out.', n: null },
    ],
    1: [{ text: 'They like it.', n: null, kind: 'good' }],
  };
  const fixes = [
    { id: 'grammar', items: [{ n: 1, original: 'goes', replacement: 'go' }] },
    { id: 'words', items: [{ n: 2, original: 'gone words', replacement: 'x' }] },
  ];

  it('puts each fix in its paragraph and keeps the ones it cannot place', () => {
    const sheet = buildSheet({ essayMap, marked, fixes });
    expect(sheet.paragraphs.map((entry) => entry.marks.length)).toEqual([1, 0]);
    expect(sheet.all).toHaveLength(2);
    expect(sheet.unplaced.map((fix) => fix.n)).toEqual([2]);
    expect(sheet.counts).toEqual({ grammar: 1, words: 1, clarity: 0 });
    expect(openingParagraph(sheet.paragraphs)).toBe(0);
    expect(paragraphWith(sheet.paragraphs, 'they LIKE')).toBe(1);
    expect(paragraphWith(sheet.paragraphs, 'not here')).toBeNull();
  });

  it('keeps the usage note with a suggested word', () => {
    expect(
      wordsToUse([{ original: 'good', alternatives: ['beneficial', 'useful'], context: 'note' }])
    ).toEqual([{ original: 'good', better: 'beneficial', also: ['useful'], context: 'note' }]);
  });
});

describe('the band in reach', () => {
  const rows = (...scores) => scores.map((score, index) => ({ id: `s${index}`, score }));

  it('is the smallest rise that lifts the overall band', () => {
    expect(bandInReach(rows(5.5, 5.5, 5.5, 5), ['s3'], 5.5)).toEqual({ to: 6.5, overall: 6 });
    expect(bandInReach(rows(7.5, 7, 6.5, 9), ['s2'], 7.5)).toEqual({ to: 7.5, overall: 8 });
  });
  it('raises level scores together', () => {
    expect(bandInReach(rows(6, 6, 7, 7), ['s0', 's1'], 6.5)).toEqual({ to: 6.5, overall: 7 });
  });
  it('promises nothing when the rise is too big, a score is missing or the band disagrees', () => {
    expect(bandInReach(rows(5, 6, 7, 7), ['s0'], 6.5)).toBeNull();
    expect(bandInReach(rows(6, 6, 6, 0), ['s0'], 6)).toBeNull();
    expect(bandInReach(rows(6, 6, 6, 5), ['s3'], 7)).toBeNull();
  });
  it('is the band the orange tag shows', () => {
    const reach = { to: 6.5, overall: 6 };
    const [row] = buildScoreRows(rows(5), { target: 7, raise: ['s0'], reach });
    expect(row.to).toBe(6.5);
  });
});

describe('saved text and dates', () => {
  it('puts back a quote mark lost at either end', () => {
    expect(restoreOuterQuotes('only 45% are” makes')).toBe('“only 45% are” makes');
    expect(restoreOuterQuotes('names “44%” and “7%.')).toBe('names “44%” and “7%.”');
    expect(restoreOuterQuotes('names “44%” well')).toBe('names “44%” well');
  });
  it('counts practice weeks from the report and always holds today', () => {
    const week = (now) => currentWeek('2026-11-26T10:00:00', new Date(now)).map((day) => day.key);
    expect(week('2026-11-28T09:00:00')[0]).toBe('2026-11-26');
    expect(week('2026-12-24T23:00:00')).toContain('2026-12-24');
    expect(week('2026-12-24T23:00:00')[0]).toBe('2026-12-24');
    expect(week('2026-12-23T01:00:00')[0]).toBe('2026-12-17');
  });
  it('does not call an answer short when it shows the goal length', () => {
    expect(lengthStatus({ part: 1, durationMs: 19_600 }, 'time')).toBe('ok');
    expect(lengthStatus({ part: 1, durationMs: 19_400 }, 'time')).toBe('short');
  });
});

describe('speaking fix cards', () => {
  it('do not repeat grammar advice next to a grammar card', () => {
    const views = [
      {
        issues: ['grammar'],
        ratio: 1,
        feedback: { grammaticalErrors: [{ incorrect: 'more clearly', correct: 'clearer' }] },
      },
    ];
    const improvements = [
      { area: 'Grammatical Range & Accuracy', tip: 'Review comparative forms.' },
      { area: 'Fluency & Coherence', tip: 'Give an example.' },
      { area: 'Development', tip: 'Add one detail.' },
    ].map(compactDevelopmentArea);
    const fixes = buildFixes({ topFix: null, summary: { improvements } }, views, []);
    expect(fixes.map((fix) => fix.text ?? fix.title)).toEqual([
      'fixGrammar',
      'skillFluency',
      'Development',
    ]);
  });

  it.each([
    ['bn', 'ব্যাকরণ', 'ক্রিয়ার রূপ দেখুন।'],
    ['hi', 'व्याकरण', 'क्रिया का रूप देखें।'],
    ['ru', 'Грамматика', 'Проверьте форму глагола.'],
    ['ur', 'گرامر', 'فعل کی شکل دیکھیں۔'],
    ['fa', 'دستور زبان', 'شکل فعل را بررسی کنید.'],
  ])('keep the notes and the skill of a tip translated to %s', (_, area, tip) => {
    const { improvements: tagged } = withTipSkills({
      improvements: [{ area: 'Grammatical Range & Accuracy', tip: 'Check the verb form.' }],
    });
    const summary = buildSpeakingReportSummary({
      strengths: [tip],
      improvements: [{ ...tagged[0], area, tip }],
    });
    expect(summary.strengths).toHaveLength(1);
    expect(summary.improvements).toEqual([{ skill: 'grammar', title: area, content: tip }]);
  });
});

describe('the chart check', () => {
  const check = (originalSource) =>
    buildChartCheck({
      taskType: 'Task 1',
      originalSource,
      taskAnalysis: {
        visualType: 'process diagram',
        alignment: 'partial',
        observedFeatures: ['Moist air rises and cools on the windward side.'],
      },
    });

  it('asks for missing features only when some are missing', () => {
    expect(check('Moist air rises and cools near the windward side.').message).not.toMatch(/Add/);
    expect(check('Prices went up in three cities.').message).toMatch(/Add the main features/);
  });
});
