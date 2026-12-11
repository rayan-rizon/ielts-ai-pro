import { hasContentAccess } from '@/features/subscription/config/contentAccess';

export function isObjectiveTestLocked(test, user, isAdmin) {
  if (isAdmin) return false;
  // A free mock set paper is open to Free learners outside the starter window.
  if (test.free_mock) return false;
  const requiredTier =
    test.free_starter === false && test.access_tier === 'free' ? 'pro' : test.access_tier;
  return !hasContentAccess(user, requiredTier);
}
