import React, { startTransition, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import PropTypes from 'prop-types';
import { getAuthUserId, hasAdminAccess } from '@/features/auth/utils/adminAccess';
import PremiumLoading from '@/components/ui/PremiumLoading';

/** With the shell loaded, the route opens at once and only the page area waits. */
const shellIsReady = (preload) => preload.shellReady?.() ?? true;

/**
 * Fetches the page's code alongside the session check, not after it, and says
 * when the page can open.
 *
 * If the loader is already up, it is held until that code lands as well.
 * Opening in a transition keeps the same loader on screen while lazy components
 * resolve; otherwise Suspense swaps in a second one that restarts the animation.
 */
const usePreloadedCode = (preload, authPending) => {
  const [codeReady, setCodeReady] = useState(
    () => !preload || (!authPending && shellIsReady(preload))
  );

  useEffect(() => {
    preload?.();
  }, [preload]);

  useEffect(() => {
    if (codeReady || authPending) return undefined;
    let active = true;
    preload().finally(() => {
      if (active) startTransition(() => setCodeReady(true));
    });
    return () => {
      active = false;
    };
  }, [codeReady, authPending, preload]);

  return codeReady;
};

/**
 * ProtectedRoute component that handles:
 * 1. Authentication check
 * 2. Admin authorization
 * 3. Onboarding completion check (optional)
 */
const ProtectedRoute = ({
  children,
  adminOnly = false,
  requireOnboarding = false,
  requirePro = false,
  redirectPath = '/login',
  preload,
}) => {
  const { user, loading, isAdmin, authCheckComplete, adminCheckComplete } = useAuth();
  const location = useLocation();

  // Wait for auth check to complete — show loading spinner to prevent
  // rendering protected content before Supabase verifies the session
  const authPending =
    loading || !authCheckComplete || Boolean(adminOnly && user && !adminCheckComplete);

  const codeReady = usePreloadedCode(preload, authPending);

  if (authPending) {
    return <PremiumLoading fullScreen />;
  }

  // 1. Authentication check
  if (!user) {
    // If it's an admin route, we might want to redirect to /admin/login instead
    const targetRedirect = adminOnly ? '/admin/login' : redirectPath;
    return <Navigate to={targetRedirect} state={{ from: location }} replace data-oid="l65p9c_" />;
  }

  // 2. Admin authorization check
  if (adminOnly && (!isAdmin || !hasAdminAccess(getAuthUserId(user)))) {
    // Role authorization comes from the database. Admin UI access also requires
    // an explicit login through the dedicated admin entry point for this tab.
    const targetRedirect = isAdmin ? '/admin/login' : '/dashboard';
    return <Navigate to={targetRedirect} replace data-oid="h3edd.e" />;
  }

  // 3. Pro/Premium tier requirement check
  if (requirePro && !isAdmin) {
    const tier = (user.subscription_tier || 'free').toLowerCase();
    if (tier === 'free') {
      return <Navigate to="/upgrade" replace data-oid="pro-gate" />;
    }
  }

  // 4. Onboarding completion check
  // REMOVED FORCED REDIRECT: We now allow users to navigate freely.
  // A soft prompt is shown on the Dashboard if onboarding is not completed.
  if (requireOnboarding && !isAdmin) {
    // No-op: We keep the prop for backward compatibility but remove the blocking redirect.
  }

  if (!codeReady) {
    return <PremiumLoading fullScreen />;
  }

  return children;
};

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  adminOnly: PropTypes.bool,
  requireOnboarding: PropTypes.bool,
  requirePro: PropTypes.bool,
  redirectPath: PropTypes.string,
  preload: PropTypes.func,
};

export default ProtectedRoute;
