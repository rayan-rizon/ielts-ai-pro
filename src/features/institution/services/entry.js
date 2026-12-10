import { getRequestedDestination } from '@/features/auth/utils/authDestination';
export function institutionDestination(location) {
  const destination = getRequestedDestination(location, '/institution');
  const pathname = destination.split(/[?#]/)[0];
  return pathname === '/institution' || pathname === '/institution/accept'
    ? destination
    : '/institution';
}

let applyPreloaded = false;
let loginPreloaded = false;

/** Preloads the sibling institution entry route chunk so navigation never flashes a fallback. */
export function preloadInstitutionEntryRoute(path) {
  if (path === '/institution/apply' && !applyPreloaded) {
    applyPreloaded = true;
    import('../pages/InstitutionApply').catch(() => {
      applyPreloaded = false;
    });
  } else if (path === '/institution/login' && !loginPreloaded) {
    loginPreloaded = true;
    import('../pages/InstitutionLogin').catch(() => {
      loginPreloaded = false;
    });
  }
}
