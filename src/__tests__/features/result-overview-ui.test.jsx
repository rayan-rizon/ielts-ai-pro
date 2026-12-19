import React from 'react';
import { ACCENT_INK, BODY, OUTCOME } from '@/components/results/test-results-modal/cardStyles';
import { cn } from '@/lib/utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OverviewTab } from '@/components/results/test-results-modal/OverviewTab';
import { normalizeTestResults } from '@/components/results/test-results-modal/normalizeTestResults';

const fetchRecentResultSessions = vi.hoisted(() => vi.fn());
vi.mock('@/services/premiumAnalysisService', () => ({
  fetchRecentResultSessions,
  saveResultFocusPlan: vi.fn(),
}));

// 40 questions: 1-27 right, 28-39 wrong, 40 blank. Types alternate by passage.
const details = Array.from({ length: 40 }, (_, i) => {
  const n = i + 1;
  return {
    questionId: `q${n}`,
    questionNumber: n,
    type: n <= 13 ? 'notes_completion' : n <= 26 ? 'matching_features' : 'multiple_choice',
    sectionIndex: n <= 13 ? 0 : n <= 26 ? 1 : 2,
    userAnswer: n === 40 ? '' : 'A',
    isCorrect: n <= 27,
    wasFlagged: n === 28,
  };
});
const reading = {
  bandScore: 6.5,
  totalQuestions: 40,
  correctAnswers: 27,
  timeMetrics: { totalTimeSpent: 3435 },
  answerChangeCounts: { q28: 2 },
  typeStats: {
    notes_completion: { total: 13, correct: 13 },
    matching_features: { total: 13, correct: 13 },
    multiple_choice: { total: 14, correct: 1 },
  },
  sectionStats: [
    { total: 13, correct: 13 },
    { total: 13, correct: 13 },
    { total: 14, correct: 1 },
  ],
  correctAnswersMap: Object.fromEntries(details.map((d) => [d.questionId, d])),
  responseDetails: details,
};

function renderOverview({ client = new QueryClient(), ...props } = {}, results = reading) {
  const testType = props.testType || 'reading';
  const onOpenQuestion = vi.fn();
  const onReviewAnswers = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <OverviewTab
          testResults={normalizeTestResults(results, testType)}
          testType={testType}
          isPremium
          userId="u1"
          sessionId="s1"
          onOpenQuestion={onOpenQuestion}
          onReviewAnswers={onReviewAnswers}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { onOpenQuestion, onReviewAnswers };
}

const card = (name) => screen.getByRole('region', { name });
const cell = (n) =>
  within(card('Answer map')).getByRole('button', { name: new RegExp(`^Question ${n},`) });

describe('result overview', () => {
  beforeEach(() => {
    fetchRecentResultSessions.mockReset();
    fetchRecentResultSessions.mockResolvedValue([]);
  });

  it('offers the Listening trap review only when the test passes its traps', () => {
    const onReview = vi.fn();
    renderOverview({
      testType: 'listening',
      listeningTraps: {
        traps: [
          { number: 1, status: 'fell' },
          { number: 7, status: 'avoided' },
        ],
        onReview,
      },
    });
    expect(screen.getByText('1 listening trap caught you')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review traps' }));
    expect(onReview).toHaveBeenCalledOnce();
  });

  it('shows no trap review on a Reading result', () => {
    renderOverview();
    expect(screen.queryByRole('button', { name: 'Review traps' })).toBeNull();
  });

  it('shows the score, the counts and the facts behind them', () => {
    renderOverview();
    expect(within(card('Your band')).getByText('6.5')).toBeInTheDocument();
    const answers = within(card('Your 40 answers'));
    expect(answers.getByText('39 of 40')).toBeInTheDocument();
    expect(answers.getByText('69%')).toBeInTheDocument();
    expect(answers.getByText('57m 15s')).toBeInTheDocument();
    expect(answers.getByText('1m 26s')).toBeInTheDocument();
  });

  it('shows what each next band needs, from the Listening table in Listening', () => {
    renderOverview();
    const rows = within(card('What each band needs')).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/7\.0.*27\/30.*\+3/),
      expect.stringMatching(/7\.5.*27\/33.*\+6/),
      expect.stringMatching(/8\.0.*27\/35.*\+8/),
    ]);
  });

  it('compares with the last attempts for paid learners', async () => {
    fetchRecentResultSessions.mockResolvedValue([{ score: 6 }, { score: 7 }]);
    renderOverview();
    const band = within(card('Your band'));
    expect(await band.findByText('6.0')).toBeInTheDocument();
    expect(band.getByText('Last test')).toBeInTheDocument();
    expect(band.getByText('+0.5')).toBeInTheDocument();
    expect(band.getByText('Best of last 3')).toBeInTheDocument();
    expect(band.getByText('7.0', { selector: 'dd' })).toBeInTheDocument();
  });

  it('never loads attempt history for free learners', () => {
    renderOverview({ isPremium: false });
    expect(fetchRecentResultSessions).not.toHaveBeenCalled();
    expect(within(card('Your band')).getByText('Correct')).toBeInTheDocument();
    expect(screen.queryByText('Last test')).not.toBeInTheDocument();
  });

  it('hides history already in memory once the paid plan has ended', () => {
    const client = new QueryClient();
    client.setQueryData(['premium-analysis-history', 'u1', 'reading', 's1'], [{ score: 4 }]);
    renderOverview({ isPremium: false, client });
    expect(screen.queryByText('Last test')).not.toBeInTheDocument();
  });

  it('explains the picked question and opens it', () => {
    const { onOpenQuestion } = renderOverview();
    fireEvent.click(cell(28));
    const map = within(card('Answer map'));
    expect(cell(28)).toHaveAttribute('aria-pressed', 'true');
    expect(map.getByText('2 times')).toBeInTheDocument();
    expect(map.getByText('Yes')).toBeInTheDocument();
    fireEvent.click(map.getByRole('button', { name: 'Open question 28' }));
    expect(onOpenQuestion).toHaveBeenCalledWith(28);
  });

  it('finds a question type on the map, and clears it when picked again', () => {
    renderOverview();
    const type = within(card('Where your marks went')).getByRole('button', {
      name: /Multiple Choice/,
    });
    fireEvent.click(type);
    expect(type).toHaveAttribute('aria-pressed', 'true');
    expect(cell(27)).not.toHaveAttribute('data-dim');
    expect(cell(1)).toHaveAttribute('data-dim');
    fireEvent.click(type);
    expect(cell(1)).not.toHaveAttribute('data-dim');
  });

  it('filters the map by outcome and turns off filters with nothing in them', () => {
    renderOverview({}, { ...reading, totalQuestions: 40 });
    const map = within(card('Answer map'));
    fireEvent.click(map.getByRole('button', { name: 'Skipped 1' }));
    expect(cell(40)).not.toHaveAttribute('data-dim');
    expect(cell(28)).toHaveAttribute('data-dim');
  });

  it('starts review at the first lost question of the costliest type', () => {
    const { onOpenQuestion } = renderOverview();
    fireEvent.click(screen.getByRole('button', { name: 'Review these questions' }));
    expect(onOpenQuestion).toHaveBeenCalledWith(28);
  });

  it('says what Listening does not record, instead of showing zero', () => {
    renderOverview(
      { testType: 'listening' },
      {
        ...reading,
        correctAnswersMap: undefined,
        answersMap: reading.correctAnswersMap,
        responseDetails: details.map((d) => ({ ...d, wasFlagged: null })),
      }
    );
    const map = within(card('Answer map'));
    expect(map.getAllByText('Part 3')).toHaveLength(2); // its heading, and the picked question
    expect(map.getByText('Not tracked')).toBeInTheDocument();
    expect(map.getByText('Not recorded')).toBeInTheDocument();
  });

  it('warns that habits are held back when very little was answered', () => {
    const few = details.map((d, i) => ({
      ...d,
      isCorrect: i < 2,
      userAnswer: i < 2 ? 'A' : '',
    }));
    renderOverview(
      {},
      {
        ...reading,
        bandScore: 2,
        correctAnswers: 2,
        typeStats: { notes_completion: { total: 40, correct: 2 } },
        sectionStats: [{ total: 40, correct: 2 }],
        responseDetails: few,
        correctAnswersMap: Object.fromEntries(few.map((d) => [d.questionId, d])),
      }
    );
    expect(screen.getByText('You answered 2 of 40.')).toBeInTheDocument();
  });

  it('still renders an old result that only stored its totals', () => {
    renderOverview({}, { bandScore: 6, totalQuestions: 40, correctAnswers: 25 });
    expect(screen.getByText('All questions')).toBeInTheDocument();
    expect(within(card('Your 40 answers')).getByText('Not recorded')).toBeInTheDocument();
    expect(
      screen.getByText('No question-type breakdown was recorded for this attempt.')
    ).toBeInTheDocument();
  });

  it('celebrates band 9 instead of inventing a next band', () => {
    const all = details.map((d) => ({ ...d, isCorrect: true, userAnswer: 'A' }));
    renderOverview(
      {},
      {
        ...reading,
        bandScore: 9,
        correctAnswers: 40,
        typeStats: { notes_completion: { total: 40, correct: 40 } },
        sectionStats: [{ total: 40, correct: 40 }],
        responseDetails: all,
        correctAnswersMap: Object.fromEntries(all.map((d) => [d.questionId, d])),
      }
    );
    expect(screen.getByText('You reached the top band.')).toBeInTheDocument();
    expect(screen.queryByText('Best place to start')).not.toBeInTheDocument();
  });
});

describe('outcome colours on muted text', () => {
  it('survive dark mode instead of falling back to grey', () => {
    for (const ink of [OUTCOME.correct.ink, OUTCOME.wrong.ink, OUTCOME.skipped.ink, ACCENT_INK])
      expect(cn(BODY, ink)).not.toMatch(/slate/);
  });
});
