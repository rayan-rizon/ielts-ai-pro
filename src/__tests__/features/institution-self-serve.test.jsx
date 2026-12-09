import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AcceptInvitation from '@/features/institution/pages/AcceptInvitation';
import { PilotReviewNotice } from '@/features/institution/components/workspace/PauseInstitution';
import { claimOutcome, panelPath } from '@/features/institution/services/selfServe';
import { getInstitutionPilotReadyTemplate } from '../../../supabase/functions/_shared/templates';

const state = vi.hoisted(() => ({ request: vi.fn(), refresh: vi.fn() }));
vi.mock('@/features/institution/services/institutions', () => ({
  institutionRequest: (...args) => state.request(...args),
  submitInstitutionApplication: vi.fn(),
}));
vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ refreshProfile: state.refresh, user: { id: 'me' }, isAdmin: false }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }));
vi.mock('@/features/institution/components/InstitutionLayout', () => ({
  default: ({ children }) => <div>{children}</div>,
}));

function Where() {
  const location = useLocation();
  return <p>At {location.pathname + location.search}</p>;
}
function renderAccept(search = '?token=abc') {
  render(
    <MemoryRouter initialEntries={[`/institution/accept${search}`]}>
      <Routes>
        <Route path="/institution/accept" element={<AcceptInvitation />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  state.request.mockReset();
  state.refresh.mockReset();
});
afterEach(cleanup);

describe('accepting an invitation', () => {
  it('joins automatically once signed in, with no second click', async () => {
    state.request.mockResolvedValue({ kind: 'owner', institution_id: 'school' });
    renderAccept();
    await screen.findByText('At /institution?institution=school');
    expect(state.request).toHaveBeenCalledTimes(1);
    expect(state.request).toHaveBeenCalledWith('accept', { token: 'abc' });
  });
  it('shows what went wrong and lets the person retry', async () => {
    state.request
      .mockRejectedValueOnce(new Error('Sign in with the invited email address'))
      .mockResolvedValueOnce({ kind: 'student', institution_id: 'school' });
    renderAccept();
    await screen.findByText('Sign in with the invited email address');
    expect(
      screen.getByRole('heading', { name: 'Your invitation needs attention' })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    await screen.findByText('At /settings?tab=subscription');
  });
  it('does nothing without a token', async () => {
    renderAccept('');
    await waitFor(() => expect(state.request).not.toHaveBeenCalled());
  });
});

describe('self-serve requests', () => {
  it('maps the claim result to the next screen', () => {
    expect(claimOutcome({ claimed: true, institution_id: 'x' })).toEqual({
      state: 'ready',
      institutionId: 'x',
    });
    expect(claimOutcome({ claimed: false, reason: 'unverified' })).toEqual({ state: 'verify' });
    expect(claimOutcome({ claimed: false, reason: 'none' })).toEqual({ state: 'review' });
    expect(claimOutcome(null)).toEqual({ state: 'review' });
    expect(panelPath('a b')).toBe('/institution?institution=a%20b');
  });
  it('tells the owner while pilot seats are under review, and only then', () => {
    const { rerender } = render(<PilotReviewNotice review="pending" />);
    expect(screen.getByRole('status', { name: 'Pilot seats under review' })).toHaveTextContent(
      'You can already buy seats'
    );
    rerender(<PilotReviewNotice review="approved" />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    rerender(<PilotReviewNotice review={null} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('emails approved pilot seats without any invitation to accept', () => {
    const one = getInstitutionPilotReadyTemplate({
      institutionName: 'A&B Centre',
      pilotSeats: 1,
      workspaceUrl: 'https://app.test/institution?institution=x',
    });
    expect(one.subject).toBe('Your 1 free Pro seat is ready | IELTS AI Pro');
    expect(one.html).toContain('A&amp;B Centre');
    expect(one.html).not.toMatch(/accept invitation/i);
    expect(one.text).toContain('Open your panel: https://app.test/institution?institution=x');
    expect(one.text).toContain('A&B Centre');
    const none = getInstitutionPilotReadyTemplate({
      institutionName: 'C',
      pilotSeats: 0,
      workspaceUrl: 'https://app.test/institution',
    });
    expect(none.subject).toBe('Your institution is reviewed | IELTS AI Pro');
  });
});
