import React, { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { grantAdminAccess } from '@/features/auth/utils/adminAccess';

/**
 * Supabase re-emits SIGNED_IN every time the browser tab regains focus. The
 * role re-check that follows must not close the admin gate: doing so unmounted
 * the panel, showed the loaders again and threw away unsaved editor work.
 */
const mocks = vi.hoisted(() => ({ listener: null, me: vi.fn(), session: null }));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: mocks.session }, error: null }),
      onAuthStateChange: (callback) => {
        mocks.listener = callback;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    functions: { invoke: vi.fn(async () => ({ data: null, error: null })) },
  },
}));
vi.mock('@/features/admin/services/SystemSetting', () => ({
  SystemSetting: { getAll: async () => ({}) },
}));
vi.mock('@/features/auth/services/User', () => ({
  User: { me: mocks.me, updateLastActive: vi.fn(async () => {}) },
}));

const adminProfile = { id: 'p-1', auth_id: 'admin-1', role: 'admin', onboarding_completed: true };

const Editor = () => {
  const [text, setText] = useState('');
  return <input aria-label="draft" value={text} onChange={(e) => setText(e.target.value)} />;
};

const openPanel = async () => {
  render(
    <MemoryRouter initialEntries={['/admin/panel']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/admin/panel"
            element={
              <ProtectedRoute adminOnly>
                <Editor />
              </ProtectedRoute>
            }
          />
          <Route path="/admin/login" element={<p>Admin login</p>} />
          <Route path="/dashboard" element={<p>Learner dashboard</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
  await screen.findByLabelText('draft');
  await waitFor(() => expect(mocks.listener).toBeTypeOf('function'));
};

const refocus = (session = mocks.session) =>
  act(async () => {
    mocks.listener('SIGNED_IN', session);
  });

describe('admin session re-check on tab refocus', () => {
  beforeEach(() => {
    localStorage.clear();
    // On `/` AuthProvider takes its anonymous-landing shortcut instead.
    window.history.replaceState({}, '', '/admin/panel');
    mocks.listener = null;
    mocks.session = { user: { id: 'admin-1' } };
    mocks.me.mockReset().mockResolvedValue(adminProfile);
    grantAdminAccess('admin-1');
  });

  it('keeps the panel mounted while the same admin is re-checked', async () => {
    await openPanel();
    const field = screen.getByLabelText('draft');
    mocks.me.mockReturnValue(new Promise(() => {}));

    await refocus();

    expect(screen.getByLabelText('draft')).toBe(field);
  });

  it('keeps the panel mounted when the re-check fails on a flaky network', async () => {
    await openPanel();
    const field = screen.getByLabelText('draft');
    mocks.me.mockRejectedValue(new Error('Failed to fetch'));

    await refocus();

    expect(screen.getByLabelText('draft')).toBe(field);
  });

  it('closes the panel when the re-check says the role was revoked', async () => {
    await openPanel();
    mocks.me.mockResolvedValue({ ...adminProfile, role: 'user' });

    await refocus();

    expect(await screen.findByText('Learner dashboard')).toBeInTheDocument();
  });

  it('closes the gate while a different account is being verified', async () => {
    await openPanel();
    mocks.me.mockReturnValue(new Promise(() => {}));

    await refocus({ user: { id: 'someone-else' } });

    expect(screen.queryByLabelText('draft')).not.toBeInTheDocument();
  });

  it('verifies from scratch after a sign-out', async () => {
    await openPanel();
    await act(async () => mocks.listener('SIGNED_OUT', null));
    expect(await screen.findByText('Admin login')).toBeInTheDocument();
  });
});
