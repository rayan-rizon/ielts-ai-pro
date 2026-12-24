import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SpeakingFacts } from '@/features/testing/speaking/components/desk/SpeakingFacts';
import { ScoreColumns, ScoreRings } from '@/features/testing/report-desk/components/ScoreViews';
import { deskT } from '@/features/testing/report-desk/deskStrings';

const measured = {
  answerCount: 9,
  words: 610,
  speakingMs: 300_000,
  timedAnswers: 9,
  sampleCount: 2,
  wordsPerMinute: 98,
  clarity: 84,
  prosody: 61,
  linkingWords: ['however'],
};
const show = (changes = {}) =>
  render(<SpeakingFacts t={deskT('en')} delivery={{ ...measured, ...changes }} />);
const tile = (name) => screen.getByRole('heading', { name }).parentElement;

describe('the speaking facts', () => {
  it('says what each measured number means', () => {
    show();
    expect(tile('Pace')).toHaveTextContent('98words a minuteA little slow. Aim for 110 to 150.');
    expect(tile('Clarity')).toHaveTextContent('84out of 100Easy to understand.');
    expect(tile('Rhythm')).toHaveTextContent('61out of 100Say the key words more strongly.');
  });

  it('keeps every tile and gives the reason when nothing was measured', () => {
    show({ wordsPerMinute: null, clarity: null, prosody: null, timedAnswers: 0, sampleCount: 0 });
    expect(tile('Pace')).toHaveTextContent('Not measuredThis test did not save your answer times.');
    expect(tile('Clarity / Rhythm')).toHaveTextContent('No sound sample was saved for this test.');
  });

  it('tells a short test and a sample without rhythm apart from an old test', () => {
    show({ wordsPerMinute: null, prosody: null });
    expect(tile('Pace')).toHaveTextContent('Speak for at least 30 seconds in total.');
    expect(tile('Rhythm')).toHaveTextContent('The sound check gave no rhythm score.');
  });
});

describe('the score panel', () => {
  const row = { score: 6, to: null, arc: 80, gapArc: 0, note: '' };
  const rows = [
    { ...row, id: 'grammar', label: 'Grammar', canOpen: true },
    { ...row, id: 'other', label: 'Other', canOpen: false },
  ];
  const props = { t: deskT('en'), rows, overall: 6, overallLabel: 'Band', target: 7 };

  it('opens a section from a ring, its row and the middle', () => {
    const onPick = vi.fn();
    const onOverall = vi.fn();
    const { container } = render(<ScoreRings {...props} onPick={onPick} onOverall={onOverall} />);
    expect(container.querySelectorAll('.rd-ring')).toHaveLength(1);
    fireEvent.click(container.querySelector('.rd-ring circle'));
    fireEvent.click(screen.getByRole('button', { name: /Grammar/ }));
    expect(onPick.mock.calls).toEqual([['grammar'], ['grammar']]);
    fireEvent.click(screen.getByRole('button', { name: /Band/ }));
    expect(onOverall).toHaveBeenCalledTimes(1);
  });

  it('opens a section from a column, and only where there is one', () => {
    const onPick = vi.fn();
    render(<ScoreColumns {...props} onPick={onPick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onPick).toHaveBeenCalledWith('grammar');
  });
});
