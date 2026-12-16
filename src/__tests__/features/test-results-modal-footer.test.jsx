import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import TestResultsModal from '@/components/results/TestResultsModal';

const baseResult = {
  bandScore: 6.5,
  correctAnswers: 22,
  totalQuestions: 40,
  typeStats: { multiple_choice: { correct: 22, total: 40 } },
  sectionStats: [{ correct: 22, total: 40 }],
};

function renderModal(props) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TestResultsModal
          showResults
          testResults={baseResult}
          testData={{}}
          onClose={() => {}}
          onReviewAnswers={() => {}}
          celebrate={false}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('TestResultsModal footer — XP and plan status', () => {
  it('shows the XP actually earned this attempt instead of dropping it silently', () => {
    renderModal({
      earnedXP: { xp: 220, bonus: 250, streak: 3 },
      user: { subscription_tier: 'free' },
    });

    expect(screen.getByText('+470 XP earned')).toBeInTheDocument();
    expect(screen.getByText('Includes a +250 perfect bonus')).toBeInTheDocument();
    // The XP figure takes priority over the plan-status chip when both apply.
    expect(screen.queryByText('Pro analysis')).not.toBeInTheDocument();
  });

  it('reports the account addition when there was no perfect bonus', () => {
    renderModal({
      earnedXP: { xp: 140, bonus: 0, streak: 1 },
      user: { subscription_tier: 'premium' },
    });

    expect(screen.getByText('+140 XP earned')).toBeInTheDocument();
    expect(screen.getByText('Added to your account')).toBeInTheDocument();
  });

  it('falls back to the upgrade prompt for a free account with no XP yet', () => {
    renderModal({ user: { subscription_tier: 'free' } });

    expect(screen.getByText('Pro analysis')).toBeInTheDocument();
    expect(screen.getByText('Unlock all insights')).toBeInTheDocument();
    expect(screen.queryByText(/XP earned/)).not.toBeInTheDocument();
  });

  it('falls back to plan status for a paid account with no XP yet', () => {
    renderModal({ user: { subscription_tier: 'pro' } });

    expect(screen.getByText('Premium unlocked')).toBeInTheDocument();
    expect(screen.getByText('Full analysis visible')).toBeInTheDocument();
  });

  it('never crashes when earnedXP is not provided at all', () => {
    renderModal({ user: { subscription_tier: 'free' }, earnedXP: undefined });
    expect(screen.getByText('Pro analysis')).toBeInTheDocument();
  });
});

describe('TestResultsModal shell', () => {
  it('is a named dialog that takes focus and closes on Escape', () => {
    const onClose = vi.fn();
    renderModal({ onClose });
    const dialog = screen.getByRole('dialog', { name: 'IELTS Reading result' });
    expect(dialog).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes before opening a question, so the learner lands on it', () => {
    const calls = [];
    renderModal({
      onClose: () => calls.push('close'),
      onNavigateToQuestion: (n) => calls.push(n),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Question 3, not recorded' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open question 3' }));
    expect(calls).toEqual(['close', 3]);
  });

  it('plays each tab’s entrance on its first visit only', () => {
    renderModal();
    const panel = () => within(screen.getByRole('tabpanel'));
    const entering = () => screen.getByRole('tabpanel').querySelector('.rc-enter');
    const open = (name) => fireEvent.mouseDown(screen.getByRole('tab', { name }));
    expect(entering()).not.toBeNull();
    open('Deep Analysis');
    expect(panel().getByText('Fix these first')).toBeInTheDocument();
    expect(entering()).not.toBeNull();
    open('Overview');
    expect(entering()).toBeNull();
    open('Deep Analysis');
    expect(entering()).toBeNull();
  });
});

describe('TestResultsModal tab switching', () => {
  it('does not slide the panel, which would overflow it and resize the cards', () => {
    renderModal({ user: { subscription_tier: 'pro' } });

    for (const name of ['Deep Analysis', 'Overview']) {
      fireEvent.mouseDown(screen.getByRole('tab', { name }));
      const panel = screen.getByRole('tabpanel');
      expect(panel).toHaveClass('data-[state=active]:animate-none!');
      expect(panel.parentElement).toHaveClass('[scrollbar-gutter:stable]');
    }
  });
});
