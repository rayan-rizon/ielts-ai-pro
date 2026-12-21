import { lazy } from 'react';
import { resolveActiveTab } from './adminTabs';

const TAB_IMPORTS = {
  overview: () => import('@/components/admin/AdminOverview'),
  institutions: () =>
    import('@/features/institution/components/InstitutionWorkspace').then((module) => ({
      default: module.InstitutionAdmin,
    })),
  users: () => import('@/components/admin/UserManagement'),
  tests: () => import('@/components/admin/tests'),
  resources: () => import('@/components/admin/ResourceManagement'),
  'ai-usage': () => import('@/components/admin/AIUsageManagement'),
  'feature-requests': () => import('@/components/admin/FeatureRequestManagement'),
  'test-reports': () => import('@/components/admin/TestIssueReports'),
  promo: () => import('@/components/admin/PromoManagement'),
  referrals: () => import('@/components/admin/ReferralManagement'),
  marketing: () => import('@/components/admin/marketing/MarketingHub'),
  payments: () => import('@/components/admin/PaymentManagement'),
  notifications: () => import('@/components/admin/communications'),
  settings: () => import('@/components/admin/settings/GlobalSettings'),
  'user-analytics': () => import('@/components/admin/UserAnalytics'),
  'revenue-analytics': () => import('@/components/admin/RevenueAnalytics'),
};

const lazyPages = Object.fromEntries(
  Object.entries(TAB_IMPORTS).map(([id, load]) => [id, lazy(load)])
);
const loadedPages = {};

/**
 * The tab's component, or its lazy version while the chunk is still missing.
 * `lazy` always suspends once, and React then holds the fallback for 300ms even
 * if the chunk is cached, so a preloaded tab must bypass it to open instantly.
 * The result changes when the chunk lands: read it once per tab visit.
 */
export const getAdminTabPage = (id) => loadedPages[id] ?? lazyPages[id];

const preloadPage = async (id) => {
  try {
    loadedPages[id] = (await TAB_IMPORTS[id]()).default;
  } catch {
    // Only a head start: rendering the tab requests the chunk again and
    // reports the error properly.
  }
};

export const preloadAdminTab = (search) => preloadPage(resolveActiveTab(search));

/** Fetch the remaining tabs so switching between them needs no chunk download. */
export const preloadAllAdminTabs = () => Promise.all(Object.keys(TAB_IMPORTS).map(preloadPage));
