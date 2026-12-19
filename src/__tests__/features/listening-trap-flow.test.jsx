import React from 'react';
import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildListeningTraps,
  getTrapExcerpt,
  summarizeTraps,
  trapHeadline,
} from '@/features/testing/listening/components/ListeningTest/utils/listeningTraps';
import { CAMBRIDGE_21_TEST_1_ID } from '@/features/testing/listening/components/ListeningTest/utils/cambridge21Test1Evidence';
import { ListeningTrapProvider } from '@/features/testing/listening/components/ListeningTest/context/ListeningTrapContext';
import { useListeningTrapList } from '@/features/testing/listening/components/ListeningTest/hooks/useListeningTrapList';
import ListeningTrapPanel from '@/features/testing/listening/components/ListeningTest/components/traps/ListeningTrapPanel';
import ListeningTrapMarker from '@/features/testing/listening/components/ListeningTest/components/traps/ListeningTrapMarker';
import ListeningTrapBar from '@/features/testing/listening/components/ListeningTest/components/traps/ListeningTrapBar';
import ListeningTrapWalkthrough from '@/features/testing/listening/components/ListeningTest/components/traps/ListeningTrapWalkthrough';
import TrapStrip from '@/components/results/test-results-modal/TrapStrip';
import TrapCard from '@/features/testing/listening/components/ListeningTest/components/traps/TrapCard';

const part1 = {
  audio_url: 'https://media.ieltsai.pro/listening/c21-t1/part-1.mp3',
  srt_content: [
    '1',
    '00:01:49,000 --> 00:01:55,000',
    "You'd be in a small group, usually about eight people, but no more than 10.",
    '',
    '2',
    '00:04:31,000 --> 00:04:47,000',
    'Well, we provide wet suits and life jackets. And a towel, yes.',
  ].join('\n'),
};
const part2 = {
  audio_url: 'https://media.ieltsai.pro/listening/c21-t1/part-2.mp3',
  srt_content: [
    '1',
    '00:01:45,000 --> 00:02:07,000',
    "There's very unlikely to be any catering, but make sure your transport costs are covered.",
  ].join('\n'),
};
const scored = (questionNumber, userAnswer, correctAnswer, isCorrect) => ({
  questionNumber: String(questionNumber),
  userAnswer,
  correctAnswer,
  isCorrect,
});
const correctAnswersMap = {
  q1: scored(1, '8', '10 / ten', false),
  q7: scored(7, '', 'towel', false),
  q11: scored(11, 'A. travel expenses', 'A. travel expenses', true),
};
const traps = () =>
  buildListeningTraps({
    testId: CAMBRIDGE_21_TEST_1_ID,
    sections: [part1, part2],
    correctAnswersMap,
  });

let play;
let pause;
beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => {
  play.mockRestore();
  pause.mockRestore();
});

describe('listening trap data', () => {
  it('lists every supported trap across parts with how the learner did', () => {
    expect(traps().map(({ number, partIndex, status }) => [number, partIndex, status])).toEqual([
      [1, 0, 'fell'],
      [7, 0, 'skipped'],
      [11, 1, 'avoided'],
    ]);
    expect(traps()[0]).toMatchObject({
      audioUrl: part1.audio_url,
      userAnswer: '8',
      correctAnswer: '10 / ten',
      trapPhrase: 'usually about eight people',
      answerPhrase: 'no more than 10',
      clip: [109, 115],
    });
  });

  it('leaves out traps for questions that were not scored', () => {
    const numbers = buildListeningTraps({
      testId: CAMBRIDGE_21_TEST_1_ID,
      sections: [part1, part2],
      correctAnswersMap: { q1: correctAnswersMap.q1 },
    }).map((trap) => trap.number);
    expect(numbers).toEqual([1]);
  });

  it('keeps traps hidden until the test is finished', () => {
    const args = {
      testData: { id: CAMBRIDGE_21_TEST_1_ID },
      sections: [part1, part2],
      correctAnswersMap,
    };
    const { result, rerender } = renderHook((props) => useListeningTrapList(props), {
      initialProps: { ...args, isFinished: false },
    });
    expect(result.current).toEqual([]);
    rerender({ ...args, isFinished: true });
    expect(result.current.map((trap) => trap.number)).toEqual([1, 7, 11]);
  });

  it('returns no traps for a test without trap evidence', () => {
    expect(buildListeningTraps({ testId: 'other', sections: [part1], correctAnswersMap })).toEqual(
      []
    );
  });

  it('takes the spoken line for the trap clip from the audioscript', () => {
    expect(getTrapExcerpt(part1.srt_content, [109, 115])).toBe(
      "You'd be in a small group, usually about eight people, but no more than 10."
    );
  });

  it('keeps only the lines between the trap and the answer', () => {
    const srt = [
      '1',
      '00:00:10,000 --> 00:00:14,000',
      'Good morning, everyone, and welcome to the centre.',
      '',
      '2',
      '00:00:14,000 --> 00:00:18,000',
      'It used to cost £38 a month.',
      '',
      '3',
      '00:00:18,000 --> 00:00:22,000',
      "But since the summer it's been £34.",
      '',
      '4',
      '00:00:22,000 --> 00:00:26,000',
      'Now, about the opening hours.',
    ].join('\n');
    const trap = { trapPhrase: 'used to cost £38', answerPhrase: "it's been £34" };
    expect(getTrapExcerpt(srt, [10, 26], trap)).toBe(
      "It used to cost £38 a month. But since the summer it's been £34."
    );
  });

  it('counts traps by outcome', () => {
    expect(summarizeTraps(traps())).toEqual({ fell: 1, avoided: 1, skipped: 1, total: 3 });
  });

  it.each([
    [{ fell: 2, avoided: 0, skipped: 0 }, '2 listening traps caught you'],
    [{ fell: 1, avoided: 3, skipped: 0 }, '1 listening trap caught you'],
    [{ fell: 0, avoided: 2, skipped: 1 }, 'No listening trap caught you'],
    [{ fell: 0, avoided: 3, skipped: 0 }, 'You avoided every listening trap'],
  ])('words the trap headline for %j', (counts, words) => {
    expect(trapHeadline(counts)).toBe(words);
  });
});

describe('result card trap strip', () => {
  it('shows how many traps caught the learner and opens the trap review', () => {
    const onReview = vi.fn();
    render(<TrapStrip traps={traps()} onReview={onReview} />);
    expect(screen.getByText('1 listening trap caught you')).toBeVisible();
    expect(screen.getByText('1 avoided · 1 skipped')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Review traps' }));
    expect(onReview).toHaveBeenCalledOnce();
  });

  it('renders nothing when the test has no traps', () => {
    const { container } = render(<TrapStrip traps={[]} onReview={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

function Desktop({ onNavigate = vi.fn(), onEvidenceReplay = vi.fn(), children }) {
  return (
    <ListeningTrapProvider traps={traps()} isMobile={false} onNavigateToQuestion={onNavigate}>
      {children}
      <ListeningTrapPanel onEvidenceReplay={onEvidenceReplay} />
    </ListeningTrapProvider>
  );
}

describe('desktop trap review', () => {
  it('marks a blank that has a trap and opens its explanation', () => {
    const onNavigate = vi.fn();
    render(
      <Desktop onNavigate={onNavigate}>
        <ListeningTrapMarker number={1} />
        <ListeningTrapMarker number={2} />
      </Desktop>
    );
    expect(screen.queryByRole('button', { name: 'Show trap for question 2' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show trap for question 1' }));

    const panel = screen.getByRole('region', { name: 'Trap · Question 1' });
    expect(within(panel).getByText('8')).toHaveClass('line-through');
    expect(within(panel).getByText('10 / ten')).toBeVisible();
    expect(within(panel).getByText('usually about eight people')).toHaveAttribute(
      'data-listening-evidence',
      'trap'
    );
    expect(within(panel).getByText('no more than 10')).toHaveAttribute(
      'data-listening-evidence',
      'answer'
    );
    expect(within(panel).getByText('The question asks for the maximum group size.')).toBeVisible();
    expect(onNavigate).toHaveBeenCalledWith(1);
  });

  it('plays only the trap moment and follows it in the audioscript', () => {
    const onEvidenceReplay = vi.fn();
    render(
      <Desktop onEvidenceReplay={onEvidenceReplay}>
        <ListeningTrapMarker number={1} />
      </Desktop>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show trap for question 1' }));
    const panel = screen.getByRole('region', { name: 'Trap · Question 1' });
    const audio = panel.querySelector('audio');
    expect(audio.getAttribute('src')).toBe(`${part1.audio_url}#t=109,115`);
    expect(play).toHaveBeenCalled();
    expect(onEvidenceReplay).toHaveBeenCalledWith(
      expect.objectContaining({ number: 1, clip: [109, 115] }),
      audio
    );
    audio.currentTime = 115;
    fireEvent.timeUpdate(audio);
    expect(pause).toHaveBeenCalled();
  });

  it('steps to the next trap, crossing into the next part', () => {
    const onNavigate = vi.fn();
    render(
      <Desktop onNavigate={onNavigate}>
        <ListeningTrapBar />
      </Desktop>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Trap for question 7' }));
    fireEvent.click(screen.getByRole('button', { name: /next trap/i }));
    expect(screen.getByRole('region', { name: 'Trap · Question 11' })).toBeVisible();
    expect(onNavigate).toHaveBeenLastCalledWith(11);
  });

  it('closes the explanation', () => {
    render(
      <Desktop>
        <ListeningTrapMarker number={1} />
      </Desktop>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show trap for question 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close trap' }));
    expect(screen.queryByRole('region', { name: /Trap · Question/ })).toBeNull();
  });

  it('adds no marker to a question that spans several numbers', () => {
    render(
      <Desktop>
        <ListeningTrapMarker number={11} lastNumber={12} />
      </Desktop>
    );
    expect(screen.queryByRole('button', { name: /show trap/i })).toBeNull();
  });

  it('adds nothing to a blank outside a trap review', () => {
    const { container } = render(<ListeningTrapMarker number={1} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('trap card answers', () => {
  it('shows a long answer in full instead of cutting it off', () => {
    const answer = 'C. The use of new technology in agriculture';
    const [trap] = traps();
    render(
      <TrapCard trap={{ ...trap, status: 'skipped', userAnswer: '', correctAnswer: answer }} />
    );
    const shown = screen.getByText(answer);
    expect(shown.closest('.truncate')).toBeNull();
  });
});

describe('phone trap walkthrough', () => {
  function Phone({ onNavigate = vi.fn() }) {
    return (
      <ListeningTrapProvider traps={traps()} isMobile onNavigateToQuestion={onNavigate}>
        <ListeningTrapBar />
        <ListeningTrapWalkthrough />
      </ListeningTrapProvider>
    );
  }

  it('walks through one trap at a time', () => {
    render(<Phone />);
    fireEvent.click(screen.getByRole('button', { name: 'Trap for question 1' }));
    const sheet = screen.getByRole('dialog', { name: 'Listening traps' });
    expect(within(sheet).getByText('1 of 3')).toBeVisible();
    expect(within(sheet).getByText('usually about eight people')).toBeVisible();
    fireEvent.click(within(sheet).getByRole('button', { name: /next trap/i }));
    expect(within(sheet).getByText('2 of 3')).toBeVisible();
    expect(within(sheet).getByText('Not answered')).toBeVisible();
  });

  it('opens the question in the test and offers a way back', () => {
    const onNavigate = vi.fn();
    render(<Phone onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trap for question 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'See Q1 in the test' }));
    expect(screen.queryByRole('dialog', { name: 'Listening traps' })).toBeNull();
    expect(onNavigate).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByRole('button', { name: 'Back to traps' }));
    expect(screen.getByRole('dialog', { name: 'Listening traps' })).toBeVisible();
  });

  it('brings the exact blank into view, even inside a wide table', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(
      <ListeningTrapProvider traps={traps()} isMobile onNavigateToQuestion={vi.fn()}>
        <ListeningTrapBar />
        <ListeningTrapMarker number={1} />
        <ListeningTrapWalkthrough />
      </ListeningTrapProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Trap for question 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'See Q1 in the test' }));
    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ inline: 'center' }))
    );
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(
      screen.getByRole('button', { name: 'Show trap for question 1' })
    );
    delete Element.prototype.scrollIntoView;
  });

  it('does not open the desktop panel route on phone', () => {
    const onNavigate = vi.fn();
    render(<Phone onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Trap for question 1' }));
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
