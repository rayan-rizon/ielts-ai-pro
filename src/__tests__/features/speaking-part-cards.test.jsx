import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { deskT } from '@/features/testing/report-desk/deskStrings';
import { PartCards } from '@/features/testing/speaking/components/desk/PartCards';
import { answerView, buildParts } from '@/features/testing/speaking/utils/speakingDeskModel';

const answer = (id, part, words, extra) => ({ id, part, words, durationMs: null, ...extra });
const partsFrom = (answers) => {
  const summary = {
    parts: [
      { band: 7, observation: 'Clear but brief.' },
      { band: 7.5, observation: 'A well told story.' },
      { band: null },
    ],
  };
  const views = answers.map((item) => answerView(item, 'words'));
  return buildParts({ basis: 'words', summary }, views);
};
const show = (parts, activePart = 1) => {
  const onChoose = vi.fn();
  const view = render(
    <PartCards t={deskT('en')} parts={parts} activePart={activePart} onChoose={onChoose} />
  );
  const heights = [...view.container.querySelectorAll('.rd-pv i')].map((i) => i.style.height);
  return { onChoose, heights };
};

describe('the part cards', () => {
  it('fills a bubble towards the goal, and shows only the open part’s note', () => {
    const { heights, onChoose } = show(partsFrom([answer('a', 1, 21), answer('b', 3, 90)]));
    expect(heights).toEqual(['60%', '100%']);
    expect(screen.getByText('21 words')).toBeInTheDocument();
    expect(screen.getByText('Too short')).toBeInTheDocument();
    expect(screen.getByText('Long enough')).toBeInTheDocument();
    expect(screen.getByText('Clear but brief.')).toBeInTheDocument();
    expect(screen.queryByText('A well told story.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Part 3/ }));
    expect(onChoose).toHaveBeenCalledWith(3);
    expect(screen.getByRole('button', { name: /Part 2/ })).toBeDisabled();
  });

  it('averages a full part, and counts its long answers', () => {
    const { heights } = show(partsFrom([answer('a', 1, 14), answer('b', 1, 42)]));
    expect(heights).toEqual(['40%', '100%']);
    expect(screen.getByText('Average: 28 words')).toBeInTheDocument();
    expect(screen.getByText('Long enough: 1 of 2')).toBeInTheDocument();
  });

  it('does not let a short follow-up lower the length of the talk', () => {
    const talk = answer('a', 2, 160, { isLongTurn: true });
    const { heights } = show(partsFrom([talk, answer('b', 2, 40)]), 2);
    expect(heights[0]).toBe('100%');
    expect(screen.getByText('160 words', { exact: false, selector: 'b' })).toBeInTheDocument();
    expect(screen.getByText('Goal: 160 words')).toBeInTheDocument();
  });
});
