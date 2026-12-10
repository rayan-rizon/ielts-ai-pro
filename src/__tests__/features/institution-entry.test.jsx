import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import InstitutionApply from '@/features/institution/pages/InstitutionApply';
import InstitutionApplications from '@/features/institution/components/InstitutionApplications';
import InstitutionAdmin from '@/features/institution/components/InstitutionAdmin';
import { historyChanges, ACTION_LABELS } from '@/features/institution/services/history';
import { institutionDestination } from '@/features/institution/services/entry';
import { saveRequestedDestination } from '@/features/auth/utils/authDestination';
import { validateInstitutionApplication } from '../../../supabase/functions/_shared/institutionApplications.ts';
const state = vi.hoisted(() => ({
  submit: vi.fn(),
  request: vi.fn(),
  signUp: vi.fn(),
  user: null,
}));
vi.mock('@/features/auth/context/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { signUp: state.signUp, signInWithOtp: vi.fn() } },
}));
vi.mock('@/features/institution/services/institutions', () => ({
  submitInstitutionApplication: state.submit,
  institutionRequest: state.request,
}));
vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}));
vi.mock('@/components/shared/DocumentHead', () => ({ default: () => null }));
beforeEach(() => {
  state.submit.mockReset();
  state.request.mockReset();
  state.signUp.mockReset();
  state.user = null;
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);
const payload = {
  institution_name: ' Centre ',
  contact_name: ' Owner ',
  email: ' Owner@Example.Test ',
  country: ' Bangladesh ',
  expected_seats: '50',
  message: '',
  request_key: '20000000-0000-0000-0000-000000000001',
};
describe('institution entry boundaries', () => {
  it('shows the requested seat count in approval history without exposing internal identifiers', () => {
    expect(ACTION_LABELS.application_approved).toBe('Institution request approved');
    const changes = historyChanges({
      after_value: {
        application_id: 'private-reference',
        name: 'Centre',
        email: 'owner@example.test',
        expected_seats: 25,
      },
    });
    expect(changes).toContainEqual(
      expect.objectContaining({ label: 'Requested student seats', after: '25' })
    );
    expect(changes.some((change) => change.key === 'application_id')).toBe(false);
  });

  it('retains invitation tokens and isolates the owner destination from learner or admin history', () => {
    expect(
      institutionDestination({
        state: { from: { pathname: '/institution/accept', search: '?token=one-use' } },
      })
    ).toBe('/institution/accept?token=one-use');
    saveRequestedDestination('/dashboard');
    expect(institutionDestination(null)).toBe('/institution');
    expect(institutionDestination({ state: { from: { pathname: '/admin/panel' } } })).toBe(
      '/institution'
    );
    sessionStorage.clear();
    saveRequestedDestination('/institution/accept?token=verify', { crossTab: true });
    sessionStorage.clear();
    expect(institutionDestination(null)).toBe('/institution/accept?token=verify');
  });
  it('normalizes and whitelists public fields without accepting an access or status override', () => {
    const value = validateInstitutionApplication({
      ...payload,
      status: 'approved',
      owner_auth_id: 'hacker',
    });
    expect(value).toMatchObject({
      institution_name: 'Centre',
      contact_name: 'Owner',
      email: 'owner@example.test',
      expected_seats: 50,
    });
    expect(value).not.toHaveProperty('status');
    expect(value).not.toHaveProperty('owner_auth_id');
  });
  it.each([
    { expected_seats: true },
    { expected_seats: 0 },
    { expected_seats: 1.2 },
    { expected_seats: 100001 },
    { email: 'invalid' },
    { institution_name: 'a' },
    { request_key: 'bad' },
    { message: 'a'.repeat(2001) },
  ])('rejects invalid public input %j', (invalid) => {
    expect(() => validateInstitutionApplication({ ...payload, ...invalid })).toThrow();
  });
});
function fillApplication() {
  for (const [label, value] of [
    ['Institution name', 'IELTS Centre'],
    ['Contact person', 'Owner Name'],
    ['Work email', 'owner@example.test'],
    ['Country', 'Bangladesh'],
    ['Expected student seats', '50'],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}
function Where() {
  const location = useLocation();
  return <p>At {location.pathname + location.search}</p>;
}
function renderApply() {
  render(
    <MemoryRouter initialEntries={['/institution/apply']}>
      <Routes>
        <Route path="/institution/apply" element={<InstitutionApply />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}
function fillPasswords(password = 'Lantern-Harbor42', confirmation = password) {
  fireEvent.change(screen.getByLabelText('Create a password'), { target: { value: password } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: confirmation } });
}
describe('public institution requests', () => {
  it('requires a country, asks for a password and explains how access works', () => {
    renderApply();
    const country = screen.getByRole('combobox', { name: 'Country' });
    expect(country).toBeRequired();
    expect(country).toHaveValue('');
    expect(country.checkValidity()).toBe(false);
    fireEvent.change(country, { target: { value: 'Bangladesh' } });
    expect(country.checkValidity()).toBe(true);
    const steps = screen.getByRole('list', { name: 'How institution access works' });
    for (const step of ['Create your account', 'Confirm your email', 'Free pilot seats'])
      expect(steps).toHaveTextContent(step);
    expect(screen.getByLabelText('Create a password')).toBeRequired();
    expect(screen.getByRole('link', { name: 'Request access' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });
  it('keeps details and the idempotency key on retry, then asks to confirm the email', async () => {
    state.submit
      .mockRejectedValueOnce(new Error('Please try again'))
      .mockResolvedValueOnce({ received: true });
    state.signUp.mockResolvedValue({
      data: { user: { identities: [{ id: 'new' }] }, session: null },
      error: null,
    });
    renderApply();
    fillApplication();
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Create institution account' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Work email')).toHaveValue('owner@example.test');
    expect(state.submit.mock.calls[0][0].country).toBe('Bangladesh');
    expect(state.submit.mock.calls[0][0]).not.toHaveProperty('password');
    fireEvent.click(screen.getByRole('button', { name: 'Create institution account' }));
    await screen.findByRole('heading', { name: 'Confirm your email' });
    expect(state.submit.mock.calls[0][0].request_key).toBe(
      state.submit.mock.calls[1][0].request_key
    );
    expect(state.signUp).toHaveBeenCalledWith({
      email: 'owner@example.test',
      password: 'Lantern-Harbor42',
      options: {
        emailRedirectTo: `${window.location.origin}/institution`,
        data: { full_name: 'Owner Name' },
      },
    });
  });
  it('refuses mismatched passwords before saving anything', async () => {
    renderApply();
    fillApplication();
    fillPasswords('Lantern-Harbor42', 'Lantern-Harbor43');
    fireEvent.click(screen.getByRole('button', { name: 'Create institution account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match');
    expect(state.submit).not.toHaveBeenCalled();
    expect(state.signUp).not.toHaveBeenCalled();
  });
  it('flags a common password in the checklist and stops before saving', async () => {
    renderApply();
    fillApplication();
    fillPasswords('Password123');
    const rules = screen.getByRole('list', { name: 'Password rules' });
    expect(rules).toHaveTextContent('Hard to guess');
    fireEvent.click(screen.getByRole('button', { name: 'Create institution account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Avoid common words');
    expect(screen.getByLabelText('Create a password')).toHaveAttribute('aria-invalid', 'true');
    expect(state.submit).not.toHaveBeenCalled();
  });
  it('shows a leaked-password refusal under the password fields', async () => {
    state.submit.mockResolvedValue({ received: true });
    state.signUp.mockResolvedValue({
      data: {},
      error: { code: 'weak_password', message: 'Password is known to be weak and easy to guess' },
    });
    renderApply();
    fillApplication();
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Create institution account' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('leaked passwords');
    expect(alert).toHaveAttribute('id', 'password-problem');
    fireEvent.change(screen.getByLabelText('Create a password'), {
      target: { value: 'Orbit-Meadow-77' },
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('sends an existing account to sign in, with a sign-in link for Google users', async () => {
    state.submit.mockResolvedValue({ received: true });
    state.signUp.mockResolvedValue({
      data: { user: { identities: [] }, session: null },
      error: null,
    });
    renderApply();
    fillApplication();
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Create institution account' }));
    await screen.findByRole('heading', { name: 'You already have an account' });
    expect(screen.getByRole('link', { name: /Sign in to your panel/ })).toHaveAttribute(
      'href',
      '/institution/login'
    );
    expect(
      screen.getByRole('button', { name: 'Email me a sign-in link instead' })
    ).toBeInTheDocument();
  });
  it('opens the panel at once for a signed-in applicant, using their account email', async () => {
    state.user = { id: 'me', email: 'me@centre.test' };
    state.submit.mockResolvedValue({ received: true, claimed: true, institution_id: 'school' });
    renderApply();
    fillApplication();
    expect(screen.getByLabelText('Work email')).toHaveAttribute('readonly');
    expect(screen.queryByLabelText('Create a password')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open my institution panel' }));
    await screen.findByText('At /institution?institution=school');
    expect(state.submit.mock.calls[0][0].email).toBe('me@centre.test');
    expect(state.signUp).not.toHaveBeenCalled();
  });
});
const application = {
  id: 'app-one',
  institution_name: 'Request Centre',
  contact_name: 'Owner Name',
  email: 'owner@example.test',
  country: 'Bangladesh',
  expected_seats: 50,
  status: 'pending',
  created_at: '2026-10-03T00:00:00Z',
  pilot_default: 5,
  pilot_max: 5,
};
describe('admin request inbox', () => {
  it('opens pending applications from the main admin page and keeps an explicit partner selection', async () => {
    state.request.mockImplementation(async (action) =>
      action === 'list'
        ? { enabled: true, institutions: [], pricing: [] }
        : { entries: [application], pending_count: 1, next_cursor: null }
    );
    render(
      <MemoryRouter initialEntries={['/admin/panel?tab=institutions']}>
        <InstitutionAdmin />
      </MemoryRouter>
    );
    await screen.findByText('Request Centre');
    expect(screen.getByLabelText('1 pending requests')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Institutions/ }));
    await screen.findByText('No institutions yet');
    fireEvent(window, new Event('focus'));
    await waitFor(() => expect(screen.queryByText('Request Centre')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /^Requests/ }));
    await screen.findByText('Request Centre');
  });

  it('refreshes a previously empty inbox when the admin returns from submitting an application', async () => {
    state.request.mockResolvedValueOnce({ entries: [], pending_count: 0, next_cursor: null });
    const onPendingCountChanged = vi.fn();
    render(
      <MemoryRouter>
        <InstitutionApplications onPendingCountChanged={onPendingCountChanged} />
      </MemoryRouter>
    );
    await screen.findByText('No matching requests');
    state.request.mockResolvedValue({
      entries: [application],
      pending_count: 1,
      next_cursor: null,
    });
    fireEvent(window, new Event('focus'));
    await screen.findByText('Request Centre');
    expect(onPendingCountChanged).toHaveBeenLastCalledWith(1);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh requests' }));
    await waitFor(() => expect(state.request).toHaveBeenCalledTimes(3));
  });

  it('reports an inbox failure on the partners view instead of implying there are no requests', async () => {
    state.request.mockImplementation(async (action) => {
      if (action === 'list') return { enabled: true, institutions: [], pricing: [] };
      throw new Error('Inbox unavailable');
    });
    render(
      <MemoryRouter initialEntries={['/admin/panel?tab=institutions&view=partners']}>
        <InstitutionAdmin />
      </MemoryRouter>
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Inbox unavailable');
    expect(screen.queryByLabelText('0 pending requests')).not.toBeInTheDocument();
  });
  it('reviews the selected request, records a reason and currency, and exposes the institution link and delivery problem', async () => {
    const onApproved = vi.fn();
    state.request.mockImplementation(async (action) =>
      action === 'applications_list'
        ? { entries: [application], pending_count: 1, next_cursor: null }
        : {
            application: { ...application, status: 'approved', institution_id: 'school' },
            url: 'https://example.test/institution/accept?token=one',
            delivery_error: 'Invitation email is disabled; share the invitation link instead',
          }
    );
    render(
      <MemoryRouter>
        <InstitutionApplications onApproved={onApproved} />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Approve & invite owner' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('The invitation lasts 30 days');
    expect(screen.getByLabelText('Free pilot seats')).toHaveValue(5);
    fireEvent.change(screen.getByLabelText('Billing currency'), { target: { value: 'BDT' } });
    fireEvent.change(screen.getByLabelText('Review reason'), {
      target: { value: 'Pilot approval' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve and send invitation' }));
    await screen.findByText('Institution approved');
    expect(state.request).toHaveBeenCalledWith('application_approve', {
      application_id: 'app-one',
      currency: 'BDT',
      pilot_seats: '5',
      reason: 'Pilot approval',
    });
    expect(screen.getByRole('link', { name: 'Open institution' })).toHaveAttribute(
      'href',
      '/admin/panel?tab=institutions&institution=school'
    );
    expect(screen.getByText(/email is disabled/)).toBeInTheDocument();
    expect(onApproved).toHaveBeenCalledOnce();
  });
  it('suggests pilot seats from the request size and never invites a self-serve owner', async () => {
    const small = {
      ...application,
      id: 'app-small',
      expected_seats: 5,
      institution_id: 'small-school',
      self_serve: true,
      pilot_default: 1,
      pilot_max: 1,
    };
    state.request.mockImplementation(async (action) =>
      action === 'applications_list'
        ? { entries: [small], pending_count: 1, next_cursor: null }
        : {
            application: { ...small, status: 'approved' },
            pilot_seats: 1,
            self_serve: true,
          }
    );
    render(
      <MemoryRouter>
        <InstitutionApplications onApproved={vi.fn()} />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Approve pilot seats' }));
    const seats = screen.getByLabelText('Free pilot seats');
    expect(seats).toHaveValue(1);
    expect(seats).toHaveAttribute('max', '1');
    expect(screen.getByRole('dialog')).toHaveTextContent('Suggested 1 for 5 requested seats');
    expect(screen.queryByLabelText('Billing currency')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Review reason'), { target: { value: 'Real centre' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve pilot seats' }));
    await screen.findByText(/1 free Pro pilot seat is in their panel/);
    expect(state.request).toHaveBeenCalledWith('application_approve', {
      application_id: 'app-small',
      pilot_seats: '1',
      reason: 'Real centre',
    });
  });
  it('loads older requests and server filters without stale entries', async () => {
    state.request.mockImplementation(async (_action, data) =>
      data.status === 'declined'
        ? { entries: [], pending_count: 1, next_cursor: null }
        : {
            entries: [
              {
                ...application,
                id: data.cursor_id ? 'older' : 'newer',
                institution_name: data.cursor_id ? 'Older Centre' : 'Newer Centre',
              },
            ],
            pending_count: 1,
            next_cursor: data.cursor_id
              ? null
              : { cursor_id: 'newer', cursor_date: application.created_at },
          }
    );
    render(
      <MemoryRouter>
        <InstitutionApplications />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Load older requests' }));
    await screen.findByText('Older Centre');
    expect(screen.getByText('Newer Centre')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'declined' } });
    await screen.findByText('No matching requests');
    await waitFor(() => expect(screen.queryByText('Newer Centre')).not.toBeInTheDocument());
  });
});
