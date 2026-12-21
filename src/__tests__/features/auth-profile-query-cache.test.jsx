import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useUserProfile } from '@/features/auth/hooks/useUserProfile';
import { queryClient, queryKeys } from '@/lib/queryClient';

/**
 * Settings reads the profile through React Query. The session has already read
 * the same profile from the server, so the page must not read it a second time.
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

const profile = {
  id: 'p-1',
  auth_id: 'learner-1',
  role: 'user',
  full_name: 'Nadia',
  onboarding_completed: true,
};

const SettingsName = () => {
  const { data } = useUserProfile();
  return <p>{data ? `Name: ${data.full_name}` : 'Loading profile'}</p>;
};

const openSettings = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/settings']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsName />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );

describe('profile shared between the session and React Query', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    queryClient.clear();
    window.history.replaceState({}, '', '/settings');
    localStorage.setItem('sb-test-auth-token', '{}');
    mocks.listener = null;
    mocks.session = { user: { id: 'learner-1' } };
    mocks.me.mockReset().mockResolvedValue(profile);
  });

  it('shows the session profile on Settings without reading it again', async () => {
    openSettings();
    expect(await screen.findByText('Name: Nadia')).toBeInTheDocument();
    const readsAtOpen = mocks.me.mock.calls.length;
    await waitFor(() => expect(queryClient.getQueryData(queryKeys.user.me())).toEqual(profile));
    expect(mocks.me).toHaveBeenCalledTimes(readsAtOpen);
    expect(readsAtOpen).toBe(1);
  });
});
