import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Login from './Login';

const auth = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  resend: vi.fn(),
  google: vi.fn(),
}));
vi.mock('@/features/auth/context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/features/auth/services/User', () => ({ User: { signInWithGoogle: auth.google } }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth } }));
vi.mock('@/lib/tracking', () => ({ trackAppEvent: vi.fn() }));
vi.mock('@/lib/posthog', () => ({ captureGoogleAuthStart: vi.fn() }));
vi.mock('@/components/shared/DocumentHead', () => ({ default: () => null }));

const email = 'student@example.com';
const password = 'Practice!123';
function openPage(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Login />} />
        <Route path="/practice" element={<p>Practice page</p>} />
      </Routes>
    </MemoryRouter>
  );
}
function enter(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function click(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}
function submitSignup() {
  enter('Username', 'studybuddy');
  enter('Email address', email);
  enter('Password', password);
  click('Create account');
}
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});
describe('Learner account entry', () => {
  it('keeps the form and requested destination after a rejected sign-in', async () => {
    auth.signIn
      .mockRejectedValueOnce(new Error('Invalid login credentials'))
      .mockResolvedValueOnce({ id: 'test' });
    sessionStorage.setItem('auth_destination', '/practice');
    openPage('/login');
    enter('Email address', email);
    enter('Password', password);
    click('Sign in');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    click('Sign in');
    expect(await screen.findByText('Practice page')).toBeVisible();
    expect(auth.signIn).toHaveBeenCalledWith(email, password);
    expect(sessionStorage.getItem('auth_destination')).toBeNull();
  });
  it('validates registration, keeps referrals, and supports resend and edit', async () => {
    auth.signUp.mockResolvedValue({ session: null });
    auth.resend
      .mockResolvedValueOnce({ error: new Error('Resend unavailable') })
      .mockResolvedValueOnce({ error: null });
    openPage('/signup?ref=friend');
    enter('Username', 'studybuddy');
    enter('Email address', email);
    enter('Password', 'short');
    click('Create account');
    expect(auth.signUp).not.toHaveBeenCalled();
    submitSignup();
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith(email, password, 'studybuddy', 'friend');
    click('Resend link');
    expect(await screen.findByText('Resend unavailable')).toBeInTheDocument();
    click('Resend link');
    expect(await screen.findByRole('button', { name: /Resend in/ })).toBeDisabled();
    expect(auth.resend).toHaveBeenCalledWith(expect.objectContaining({ type: 'signup', email }));
    click(/Edit details/);
    expect(screen.getByLabelText('Email address')).toHaveValue(email);
  });
  it('continues directly when registration creates a session', async () => {
    auth.signUp.mockResolvedValue({ session: {} });
    sessionStorage.setItem('auth_destination', '/practice');
    openPage('/signup');
    submitSignup();
    expect(await screen.findByText('Practice page')).toBeVisible();
  });
  it('exchanges a Google callback and clears the fragment before navigating', async () => {
    auth.google.mockResolvedValue({});
    window.history.replaceState({}, '', '/login#id_token=mock-token');
    sessionStorage.setItem('google_oauth_nonce', 'demo-nonce');
    sessionStorage.setItem('auth_destination', '/practice');
    openPage('/login');
    await waitFor(() =>
      expect(auth.google).toHaveBeenCalledWith('mock-token', 'demo-nonce', expect.any(Function))
    );
    expect(window.location.hash).toBe('');
    expect(await screen.findByText('Practice page')).toBeVisible();
  });
});
