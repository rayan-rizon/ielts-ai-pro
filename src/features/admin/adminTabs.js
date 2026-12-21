/**
 * Admin tabs and the loading shape of each. No component imports: the route
 * fallback in App.jsx reads this from the entry bundle.
 *
 * Every step of a tab's load uses the shape listed here, so the placeholder
 * does not change layout between the chunk download and the data request.
 */
export const ADMIN_TAB_SKELETONS = {
  overview: { kpis: 6, panels: 2 },
  institutions: { kpis: 0, panels: 0, rows: 7 },
  users: { kpis: 0, panels: 0, rows: 10 },
  tests: { kpis: 4, panels: 0, rows: 8 },
  resources: { kpis: 3, panels: 0, rows: 8 },
  'ai-usage': { kpis: 4, panels: 2 },
  'feature-requests': { kpis: 0, panels: 0, rows: 7 },
  'test-reports': { kpis: 0, panels: 0, rows: 7 },
  promo: { kpis: 0, panels: 3 },
  referrals: { kpis: 5, panels: 1 },
  marketing: { kpis: 5, panels: 2 },
  payments: { kpis: 5, panels: 0, rows: 7 },
  // The Communications page. Its id stays `notifications` so existing
  // bookmarks and deep links keep working.
  notifications: { kpis: 0, panels: 2 },
  settings: { kpis: 5, panels: 2 },
  'user-analytics': { kpis: 6, panels: 2 },
  'revenue-analytics': { kpis: 3, panels: 1 },
};

export const resolveActiveTab = (search) => {
  const tab = new URLSearchParams(search).get('tab');
  return tab && Object.hasOwn(ADMIN_TAB_SKELETONS, tab) ? tab : 'overview';
};
