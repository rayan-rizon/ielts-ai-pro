import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { describe, expect, it, vi } from 'vitest';
import { DetailedAnalysisTab } from '@/components/results/test-results-modal/DetailedAnalysisTab';

vi.mock('@/services/premiumAnalysisService', () => ({
  fetchRecentResultSessions: vi.fn(() => Promise.resolve([])),
  saveResultFocusPlan: vi.fn(() => Promise.resolve({ path_id: 'p1' })),
}));

const result = {
  bandScore: 5.5,
  correctAnswers: 7,
  totalQuestions: 10,
  typeStats: {
    note_completion: { correct: 3, total: 6 },
    multiple_choice: { correct: 4, total: 4 },
  },
  sectionStats: [
    { correct: 3, total: 5 },
    { correct: 4, total: 5 },
  ],
  passageTimes: { 0: 1180, 1: 1220 },
  answerChangeCounts: { q1: 2, q3: 1 },
  errorPatterns: { confidenceIndex: 72, indecisionScore: 33 },
  responseDetails: [
    {
      questionId: 'q1',
      questionNumber: 1,
      type: 'note_completion',
      sectionIndex: 0,
      userAnswer: 'enviroment',
      correctAnswer: 'environment',
      isCorrect: false,
      wasFlagged: true,
    },
    {
      questionId: 'q2',
      questionNumber: 2,
      type: 'note_completion',
      sectionIndex: 0,
      userAnswer: '',
      correctAnswer: 'river',
      isCorrect: null,
      wasFlagged: false,
    },
    {
      questionId: 'q3',
      questionNumber: 3,
      type: 'note_completion',
      sectionIndex: 0,
      userAnswer: 'hill',
      correctAnswer: 'mountain',
      isCorrect: false,
      wasFlagged: false,
    },
    ...Array.from({ length: 7 }, (_, index) => ({
      questionId: `correct-${index}`,
      questionNumber: index + 4,
      type: index < 3 ? 'note_completion' : 'multiple_choice',
      sectionIndex: index < 2 ? 0 : 1,
      userAnswer: 'A',
      correctAnswer: 'A',
      isCorrect: true,
      wasFlagged: false,
    })),
  ],
};

/**
 * The real parent (`TestResultsModal`) mounts a `TooltipProvider`; rendering the
 * tab in isolation has to supply the same context.
 */
function renderAnalysis(props) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TooltipProvider>
          <DetailedAnalysisTab
            testResults={result}
            testType="reading"
            onUpgrade={() => {}}
            onReviewQuestion={() => {}}
            {...props}
          />
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const region = (name) => within(screen.getByRole('region', { name }));

describe('Deep Analysis', () => {
  it('explains why marks were lost, and leaves what was lost to the Overview', () => {
    renderAnalysis({ isPremium: true, userId: 'u1', sessionId: 's1' });

    for (const name of [
      'How the paper unfolded',
      'Fix these first',
      'How you worked',
      'Skills, then and now',
      'Score trend',
      'Your 7-day plan',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    for (const gone of ['Where you lost marks', 'Passage performance', 'Answer mix']) {
      expect(screen.queryByText(gone)).not.toBeInTheDocument();
    }
  });

  it('reads the habits from what was recorded', () => {
    renderAnalysis({ isPremium: true, userId: 'u1' });
    const habits = region('How you worked');
    expect(habits.getByText('72')).toBeInTheDocument();
    expect(habits.getByText('You changed 2 answers')).toBeInTheDocument();
    expect(habits.getByText('2 ended wrong')).toBeInTheDocument();
    expect(habits.getByText('1 was changed more than once.')).toBeInTheDocument();
    expect(habits.getByText(/flagged, 1 lost/)).toBeInTheDocument();
  });

  it('does not call changes zero when they were never recorded', () => {
    renderAnalysis({
      isPremium: true,
      testResults: { ...result, answerChangeCounts: undefined },
    });
    expect(
      region('How you worked').getByText('Answer changes were not recorded for this attempt.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/You changed/)).not.toBeInTheDocument();
  });

  it('shows what Listening does record, and claims nothing about confidence', () => {
    renderAnalysis({
      isPremium: true,
      testType: 'listening',
      testResults: { ...result, userResponses: result.responseDetails },
    });
    const habits = region('How you worked');
    expect(habits.queryByText('Answer confidence')).not.toBeInTheDocument();
    expect(habits.getByText('Questions answered')).toBeInTheDocument();
    expect(habits.getByText('You left 1 blank')).toBeInTheDocument();
    expect(habits.queryByText(/changes/i)).not.toBeInTheDocument();
  });

  it('never says nothing was blank when the result did not store it', () => {
    renderAnalysis({ isPremium: true, testType: 'listening' });
    const habits = region('How you worked');
    expect(habits.queryByText('You left nothing blank')).not.toBeInTheDocument();
    expect(habits.queryByText('Questions answered')).not.toBeInTheDocument();
    expect(habits.getByText('This result did not store which questions were blank.')).toBeVisible();
  });

  it('shows a spelling slip as what was written and what was right', () => {
    const responseDetails = result.responseDetails.map((detail, index) =>
      index === 0
        ? {
            ...detail,
            type: 'gap_fill',
            userAnswer: 'enviroment',
            correctAnswer: 'environment',
            isCorrect: false,
          }
        : detail
    );
    renderAnalysis({ isPremium: true, testResults: { ...result, responseDetails } });
    const row = region('Fix these first').getByRole('button', {
      name: /You wrote enviroment, correct answer environment, check the spelling/i,
    });
    expect(within(row).getByText('enviroment')).toBeVisible();
    expect(within(row).getByText('environment')).toBeVisible();
  });

  it('holds habits back when too little was answered', () => {
    const blanks = result.responseDetails.map((d, i) =>
      i < 9 ? { ...d, isCorrect: false, userAnswer: '' } : { ...d, isCorrect: true }
    );
    renderAnalysis({
      isPremium: true,
      testResults: { ...result, correctAnswers: 1, responseDetails: blanks, userResponses: blanks },
    });
    expect(region('How you worked').getByText('Too few answers to read your habits')).toBeVisible();
    expect(screen.queryByText('Answer confidence')).not.toBeInTheDocument();
  });

  it('gates the paid readings for free learners without mounting their values', () => {
    const onUpgrade = vi.fn();
    renderAnalysis({ isPremium: false, onUpgrade });

    expect(screen.getByText('Fix these first')).toBeInTheDocument();
    expect(screen.getByText('How the paper unfolded')).toBeInTheDocument();
    for (const teaser of [
      'See how you worked, not just what you scored',
      'See whether a weakness is new or permanent',
      'Track this module across every attempt',
      'Turn this result into a longer-term plan',
      'See where the clock went',
    ]) {
      expect(screen.getByText(teaser)).toBeInTheDocument();
    }
    for (const name of ['How you worked', 'Skills, then and now', 'Score trend']) {
      expect(screen.queryByRole('region', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByText('20m 20s')).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /See upgrade/i })[0]);
    expect(onUpgrade).toHaveBeenCalled();
  });

  it('shows the time on each passage and which one ran over', () => {
    renderAnalysis({ isPremium: true });
    const paper = region('How the paper unfolded');
    expect(paper.getByText('19m 40s')).toBeInTheDocument();
    expect(paper.getByText('20m 20s')).toBeInTheDocument();
    expect(paper.getByText('Passage 2 ran 0m 20s over its 20-minute share.')).toBeInTheDocument();
  });

  it('never invents time for Listening, and names where the losses cluster', () => {
    renderAnalysis({ isPremium: true, testType: 'listening' });
    const paper = region('How the paper unfolded');
    expect(paper.getByText('Part 1 cost the most, at 2 of 3 lost marks.')).toBeInTheDocument();
    expect(paper.queryByText(/\dm \d\ds/)).not.toBeInTheDocument();
  });

  it('filters the mistakes and opens the one picked', () => {
    const onReviewQuestion = vi.fn();
    renderAnalysis({ isPremium: true, onReviewQuestion });
    const fix = region('Fix these first');
    expect(fix.getAllByRole('button', { name: /^Review question/ })).toHaveLength(3);
    fireEvent.click(fix.getByRole('button', { name: 'Left blank 1' }));
    const rows = fix.getAllByRole('button', { name: /^Review question/ });
    expect(rows).toHaveLength(1);
    fireEvent.click(rows[0]);
    expect(onReviewQuestion).toHaveBeenCalledWith(2);
  });

  it('shows every mistake on request', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      questionId: `m${i}`,
      questionNumber: i + 1,
      type: 'multiple_choice',
      userAnswer: 'A',
      correctAnswer: 'B',
      isCorrect: false,
    }));
    renderAnalysis({
      isPremium: true,
      testResults: { ...result, correctAnswers: 0, responseDetails: many },
    });
    const fix = region('Fix these first');
    expect(fix.getAllByRole('button', { name: /^Review question/ })).toHaveLength(5);
    fireEvent.click(fix.getByRole('button', { name: 'Show all 10' }));
    expect(fix.getAllByRole('button', { name: /^Review question/ })).toHaveLength(10);
  });

  it('says so when there is nothing to fix', () => {
    renderAnalysis({
      isPremium: true,
      testResults: {
        ...result,
        correctAnswers: 10,
        typeStats: { multiple_choice: { correct: 10, total: 10 } },
        responseDetails: result.responseDetails.map((d) => ({ ...d, isCorrect: true })),
      },
    });
    expect(screen.getByText('Nothing to fix. Every answer was right.')).toBeInTheDocument();
  });

  it('does not claim a clean paper when an old result never stored its questions', () => {
    renderAnalysis({
      isPremium: true,
      testResults: { ...result, responseDetails: undefined },
    });
    expect(
      screen.getByText('This result did not store which questions were missed.')
    ).toBeInTheDocument();
  });

  it('plots earlier attempts with this one, oldest first', async () => {
    const { fetchRecentResultSessions } = await import('@/services/premiumAnalysisService');
    fetchRecentResultSessions.mockResolvedValueOnce([
      { score: 6.5, completed_at: '2026-02-01T10:00:00Z', content_data: {} },
      { score: 5, completed_at: '2026-01-20T10:00:00Z', content_data: {} },
    ]);
    renderAnalysis({ isPremium: true, userId: 'u1', sessionId: 's1' });
    const trend = region('Score trend');
    const points = await trend.findAllByRole('listitem');
    expect(points.map((p) => p.textContent)).toEqual([
      expect.stringContaining('5.0'),
      expect.stringContaining('6.5'),
      expect.stringMatching(/5\.5.*This test/),
    ]);
    expect(trend.getByText('6.5', { selector: 'b' })).toBeInTheDocument();
  });

  it('is honest on a first attempt', () => {
    renderAnalysis({ isPremium: true });
    expect(screen.getByText(/Not enough history yet/)).toBeInTheDocument();
    expect(region('Score trend').getByText(/first scored attempt/)).toBeInTheDocument();
  });

  it('keeps the result usable when history fails to load', async () => {
    const { fetchRecentResultSessions } = await import('@/services/premiumAnalysisService');
    fetchRecentResultSessions.mockRejectedValueOnce(new Error('offline'));
    renderAnalysis({ isPremium: true, userId: 'u1', sessionId: 's1' });
    expect(await screen.findByText(/History could not be loaded/)).toBeInTheDocument();
    expect(screen.getByText('Fix these first')).toBeInTheDocument();
  });

  it('walks through the plan day by day', () => {
    const onReviewQuestion = vi.fn();
    renderAnalysis({ isPremium: true, sessionId: 's1', onReviewQuestion });
    const plan = region('Your 7-day plan');
    expect(plan.getAllByRole('button', { name: /^Day \d/ })).toHaveLength(7);
    expect(plan.getByText('Review 3 priority mistakes')).toBeInTheDocument();
    fireEvent.click(plan.getByRole('button', { name: 'Start review' }));
    expect(onReviewQuestion).toHaveBeenCalledWith(1);
    fireEvent.click(plan.getByRole('button', { name: /^Day 7/ }));
    expect(plan.getByText('Mini retest and result comparison')).toBeInTheDocument();
    expect(plan.queryByText('Review 3 priority mistakes')).not.toBeInTheDocument();
  });

  it('cannot save a plan for an older result without a session', () => {
    renderAnalysis({ isPremium: true, sessionId: null });
    expect(screen.getByRole('button', { name: 'Save plan' })).toBeDisabled();
    expect(screen.getByText(/older result.*cannot be saved/i)).toBeInTheDocument();
  });
});
