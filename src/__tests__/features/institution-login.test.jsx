import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Login from '@/features/auth/pages/Login';
import InstitutionLogin from '@/features/institution/pages/InstitutionLogin';
const auth = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn(), user: null }));
const api = vi.hoisted(() => ({
  invitation: vi.fn(),
  reset: vi.fn(),
  update: vi.fn(),
  otp: vi.fn(),
}));
vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ loading: false, authCheckComplete: true, ...auth }),
}));
vi.mock('@/features/auth/services/User', () => ({ User: { updatePassword: api.update } }));
vi.mock('@/features/institution/services/institutions', () => ({
  institutionInvitationRequest: api.invitation,
}));
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { resetPasswordForEmail: api.reset, signInWithOtp: api.otp } },
}));
vi.mock('@/lib/tracking', () => ({ trackAppEvent: vi.fn() }));
vi.mock('@/components/shared/DocumentHead', () => ({ default: () => null }));
vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}));
function Destination() {
  const location = useLocation();
  return (
    <div>
      Destination: {location.pathname}
      {location.search}
    </div>
  );
}
function mount(institution = true, from, search = '') {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: institution ? '/institution/login' : '/login',
          search,
          state: from ? { from } : null,
        },
      ]}
    >
      <Routes>
        <Route
          path={institution ? '/institution/login' : '/login'}
          element={institution ? <InstitutionLogin /> : <Login />}
        />
        <Route path="*" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  );
}
beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset());
  auth.signIn.mockReset();
  auth.signUp.mockReset();
  auth.user = null;
  localStorage.clear();
  sessionStorage.clear();
  api.reset.mockResolvedValue({ error: null });
});
function credentials(label = /^password$/i) {
  fireEvent.change(screen.getByLabelText(/email address/i), {
    target: { value: 'owner@example.test' },
  });
  fireEvent.change(screen.getByLabelText(label), { target: { value: 'StrongPassword123!' } });
}
const invited = { pathname: '/institution/accept', search: '?token=single-use' };
const details = { email: 'owner@example.test', institution_name: 'Approved Centre', kind: 'owner' };
describe('institution sign-in integration', () => {
  it('only offers institution sign-in and application, without public registration, Google, or learner links', () => {
    mount();
    expect(
      screen.queryByRole('button', { name: /sign up|create account|google|set your password/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Apply for institution access/ })).toHaveAttribute(
      'href',
      '/institution/apply'
    );
    expect(
      screen
        .getAllByRole('link')
        .every((link) => link.getAttribute('href').startsWith('/institution/'))
    ).toBe(true);
  });
  it('shows returning owners what the panel does, not setup steps or sample data', () => {
    mount();
    expect(screen.queryByRole('list', { name: 'How institution access works' })).toBeNull();
    const example = screen.getByRole('complementary', { name: 'What the institution panel does' });
    expect(example).toHaveTextContent('IELTS seats in one place');
    expect(example).not.toHaveTextContent(/Rina|Karim|\d{2} Dec/);
  });
  it('shows invited people their steps instead of the example panel', async () => {
    api.invitation.mockResolvedValue(details);
    mount(true, invited);
    await screen.findByRole('heading', { name: 'Sign in to join Approved Centre' });
    expect(screen.getByRole('list', { name: 'How institution access works' })).toHaveTextContent(
      'Join Approved Centre'
    );
    expect(
      screen.queryByRole('complementary', { name: 'What the institution panel does' })
    ).toBeNull();
  });
  it('retains invitation token after sign-in', async () => {
    api.invitation.mockResolvedValue(details);
    auth.signIn.mockResolvedValue({ session: {} });
    mount(true, invited);
    await screen.findByRole('button', { name: /First time/ });
    credentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in and join' }));
    await screen.findByText('Destination: /institution/accept?token=single-use');
    expect(auth.signIn).toHaveBeenCalledWith('owner@example.test', 'StrongPassword123!');
  });
  it('preserves learner login and signup independently, with no institution cross-link', async () => {
    auth.signIn.mockResolvedValue({});
    mount(false, { pathname: '/dashboard' });
    expect(screen.queryByRole('link', { name: /institution owner/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up', exact: true })).toBeInTheDocument();
    credentials();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
    await screen.findByText('Destination: /dashboard');
  });
  it('keeps password recovery in the institution portal and retains the invitation', async () => {
    api.invitation.mockResolvedValue(details);
    mount(true, invited);
    await screen.findByRole('button', { name: /First time/ });
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    await screen.findByText(/a password reset link is on its way/);
    expect(api.reset).toHaveBeenCalledWith('owner@example.test', {
      redirectTo: `${window.location.origin}/institution/login?recovery=1`,
    });
    expect(localStorage.getItem('auth_destination')).toBe('/institution/accept?token=single-use');
    expect(
      screen
        .getAllByRole('link')
        .every((link) => link.getAttribute('href').startsWith('/institution/'))
    ).toBe(true);
  });
  it('allows password setup only after server validation, and binds it to the invitation rather than an editable email', async () => {
    api.invitation.mockResolvedValue(details);
    auth.signIn.mockResolvedValue({});
    mount(true, invited);
    fireEvent.click(await screen.findByRole('button', { name: /First time/ }));
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('readonly');
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account and join' }));
    await screen.findByText('Destination: /institution/accept?token=single-use');
    expect(api.invitation).toHaveBeenCalledWith('invitation_setup', {
      token: 'single-use',
      password: 'StrongPassword123!',
    });
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it('opens a new invited email straight on "create a password", with no extra click', async () => {
    api.invitation.mockResolvedValue({ ...details, has_account: false });
    mount(true, invited);
    await screen.findByRole('heading', { name: 'Join Approved Centre' });
    expect(screen.getByLabelText('New password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account and join' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /First time/ })).not.toBeInTheDocument();
  });
  it('lets an existing account without a password sign in by email link and come back to the invitation', async () => {
    api.invitation.mockResolvedValue({ ...details, has_account: true });
    api.otp.mockResolvedValue({ error: null });
    mount(true, invited);
    await screen.findByRole('heading', { name: 'Sign in to join Approved Centre' });
    expect(screen.queryByRole('button', { name: /First time/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    await screen.findByRole('heading', { name: 'Get a sign-in link' });
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('owner@example.test');
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await screen.findByText(/Sign-in link sent to/);
    expect(api.otp).toHaveBeenCalledWith({
      email: 'owner@example.test',
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/institution/login`,
      },
    });
    expect(localStorage.getItem('auth_destination')).toBe('/institution/accept?token=single-use');
  });
  it('opens the email link as its own step with only an email field, and goes back', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    await screen.findByRole('heading', { name: 'Get a sign-in link' });
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the email address');
    expect(api.otp).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a password instead' }));
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });
  it('does not expose setup for an invalid invitation', async () => {
    api.invitation.mockRejectedValue(new Error('Invitation expired'));
    mount(true, invited);
    await screen.findByText('Invitation expired');
    expect(screen.queryByRole('button', { name: /First time/ })).not.toBeInTheDocument();
  });
  it('requires an existing account to sign in without replacing its password', async () => {
    api.invitation
      .mockResolvedValueOnce(details)
      .mockResolvedValueOnce({ ...details, existing_account: true });
    mount(true, invited);
    fireEvent.click(await screen.findByRole('button', { name: /First time/ }));
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account and join' }));
    await screen.findByText(/already has an account/);
    expect(auth.signIn).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });
  it('does not redirect the authenticated recovery session before saving its password', async () => {
    auth.user = { id: 'owner' };
    mount(true, undefined, '?recovery=1');
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'StrongPassword123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save password' }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('StrongPassword123!'));
    await screen.findByText('Destination: /institution');
  });
});
