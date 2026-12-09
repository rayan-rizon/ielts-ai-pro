import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ExtraPracticeBar from '@/features/learning/components/dashboard/ExtraPracticeBar';
import PlanAlert from '@/features/learning/components/dashboard/PlanAlert';

describe('ExtraPracticeBar', () => {
  it('brings the next session to today', async () => {
    const onReschedule = vi.fn().mockResolvedValue(undefined);
    const onSelect = vi.fn();
    const task = { id: 'x', title: 'Writing Task 1 Practice Mode', estimated_time: 20 };
    render(
      <ExtraPracticeBar
        days={[
          { dateKey: '2026-12-14', tasks: [] },
          { dateKey: '2026-12-15', tasks: [task] },
        ]}
        todayKey="2026-12-14"
        onReschedule={onReschedule}
        onSelect={onSelect}
      />
    );
    expect(screen.getByText('Have more time today?')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /do it today/i }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(task));
    expect(onReschedule).toHaveBeenCalledWith(task, '2026-12-14');
  });

  it('renders nothing when no session waits', () => {
    const { container } = render(
      <ExtraPracticeBar days={[]} todayKey="2026-12-14" onReschedule={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('PlanAlert for recovery and study time', () => {
  it('shows the welcome-back message as plain status', () => {
    render(
      <PlanAlert
        attention={{
          kind: 'recovery',
          tone: 'info',
          title: 'Welcome back',
          detail: 'Two lighter days.',
        }}
        onDismiss={vi.fn()}
      />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Welcome back. Two lighter days.');
    expect(screen.queryByRole('button', { name: /change study time/i })).toBeNull();
  });

  it('offers to change study time when the suggestion asks for it', () => {
    const onAction = vi.fn();
    render(
      <PlanAlert
        attention={{
          kind: 'study_time',
          tone: 'info',
          title: 'You are studying more than your plan',
          detail: 'About 400 min a week against 285 planned.',
          action: 'customize',
        }}
        onDismiss={vi.fn()}
        onAction={onAction}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /change study time/i }));
    expect(onAction).toHaveBeenCalled();
  });
});
