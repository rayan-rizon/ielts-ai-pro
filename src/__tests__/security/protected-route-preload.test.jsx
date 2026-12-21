import React, { lazy, Suspense } from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProtectedRoute from '@/components/ProtectedRoute';
import { grantAdminAccess } from '@/features/auth/utils/adminAccess';

const pending = { user: null, loading: true, isAdmin: false, authCheckComplete: false };
const verified = {
  user: { id: 'admin-1' },
  loading: false,
  isAdmin: true,
  authCheckComplete: true,
  adminCheckComplete: true,
};
const auth = vi.hoisted(() => ({ state: null }));

vi.mock('@/features/auth/context/AuthContext', () => ({ useAuth: () => auth.state }));
vi.mock('@/components/ui/PremiumLoading', () => ({ default: () => <p>Session loader</p> }));

const setup = () => {
  let finishDownload;
  const download = new Promise((resolve) => {
    finishDownload = () => resolve({ default: () => <p>Panel</p> });
  });
  const preload = vi.fn(() => download);
  const Page = lazy(() => download);
  const tree = () => (
    <MemoryRouter initialEntries={['/admin/panel']}>
      <Suspense fallback={<p>Second loader</p>}>
        <Routes>
          <Route
            path="/admin/panel"
            element={
              <ProtectedRoute adminOnly preload={preload}>
                <Page />
              </ProtectedRoute>
            }
          />
          <Route path="/admin/login" element={<p>Admin login</p>} />
        </Routes>
      </Suspense>
    </MemoryRouter>
  );
  const view = render(tree());
  const setAuth = (state) => {
    auth.state = state;
    view.rerender(tree());
  };
  return { preload, setAuth, finishDownload };
};

describe('ProtectedRoute preload', () => {
  beforeEach(() => {
    localStorage.clear();
    grantAdminAccess('admin-1');
    auth.state = pending;
  });

  it('downloads the page during the session check and keeps one loader throughout', async () => {
    const { preload, setAuth, finishDownload } = setup();
    const loader = screen.getByText('Session loader');
    expect(preload).toHaveBeenCalled();

    setAuth(verified);
    expect(screen.getByText('Session loader')).toBe(loader);
    expect(screen.queryByText('Second loader')).not.toBeInTheDocument();

    await act(async () => finishDownload());
    expect(await screen.findByText('Panel')).toBeInTheDocument();
    expect(screen.queryByText('Second loader')).not.toBeInTheDocument();
  });

  it('redirects a signed-out visitor without waiting for the download', () => {
    const { setAuth } = setup();
    setAuth({ ...pending, loading: false, authCheckComplete: true });
    expect(screen.getByText('Admin login')).toBeInTheDocument();
  });
});
