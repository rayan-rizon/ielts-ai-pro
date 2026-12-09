import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/features/institution/services/institutions', () => ({
  institutionRequest: state.request,
}));

import InstitutionAdmin from '@/features/institution/components/InstitutionAdmin';
import InstitutionWorkspace from '@/features/institution/components/InstitutionWorkspace';

beforeEach(() => {
  state.request.mockReset();
});
afterEach(cleanup);

const renderAt = (ui, path = '/admin?tab=institutions&view=partners') =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

describe('institution loading states', () => {
  it('shows a page-shaped skeleton while institutions load', () => {
    state.request.mockReturnValue(new Promise(() => {}));
    renderAt(<InstitutionAdmin />);
    expect(screen.getByRole('status', { name: 'Loading institutions' })).toBeInTheDocument();
    expect(screen.queryByText(/Loading institutions…/)).not.toBeInTheDocument();
  });

  it('explains a failed load and retries', async () => {
    state.request.mockRejectedValue(new Error('Network unavailable'));
    renderAt(<InstitutionAdmin />);
    expect(await screen.findByText('Institutions could not load')).toBeInTheDocument();
    expect(screen.getByText('Network unavailable')).toBeInTheDocument();
    const calls = state.request.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(state.request.mock.calls.length).toBeGreaterThan(calls);
  });

  it('shows the institution skeleton, then an error with retry', async () => {
    state.request.mockReturnValueOnce(new Promise(() => {}));
    const { unmount } = renderAt(<InstitutionWorkspace institutionId="school" admin />);
    expect(screen.getByRole('status', { name: 'Loading institution' })).toBeInTheDocument();
    unmount();
    state.request.mockRejectedValue(new Error('Institution access denied'));
    renderAt(<InstitutionWorkspace institutionId="school" admin />);
    expect(await screen.findByText('This institution could not load')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
