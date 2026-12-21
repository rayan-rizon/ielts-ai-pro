import { useState, useEffect, useMemo, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, m } from 'framer-motion';
import { scheduleIdle } from '@/lib/scheduleIdle';
import { useRangeAnalytics } from '@/hooks/admin/useRangeAnalytics';
import { ADMIN_PAGE_TRANSITION, refreshing } from '@/components/admin/ui/primitives';
import { AdminLoadError } from '@/components/admin/ui/AdminLoadError';
import { AdminPageShell, AdminPageSkeleton } from '@/components/admin/ui/AdminPageSkeleton';
import { ADMIN_TAB_SKELETONS, resolveActiveTab } from '@/features/admin/adminTabs';
import { getAdminTabPage, preloadAllAdminTabs } from '@/features/admin/adminTabPages';
import { AnalyticsService } from '@/features/admin/services/AnalyticsService';

const fetchUserIntelligence = (range) => AnalyticsService.getUserIntelligence(range);
const fetchRevenueIntelligence = (range) => AnalyticsService.getRevenueIntelligence(range);

const toUserReport = (data) => ({
  stats: {
    totalUsers: data.totalUsers,
    activeUsers: data.activeUsers,
    testers: data.testers,
    payingUsers: data.payingUsers,
    completedTests: data.completedTests,
    conversionRate: data.conversionRate,
    activationRate: data.activationRate,
    newUsers: data.newUsers,
    engagement: data.engagement || {},
    geoSummary: data.geoSummary || {},
  },
  analyticsData: {
    userGrowthData: data.trend,
    recentSignups: data.recentSignups,
    funnel: data.funnel,
    geography: data.geography || [],
    acquisitionChannels: data.acquisitionChannels || [],
  },
});

const toRevenueReport = (data) => ({
  stats: {
    activeSubscribers: data.activeSubscribers,
    cancellingSubscribers: data.cancellingSubscribers,
    expiringSubscribers: data.expiringSubscribers,
    failedPayments: data.failedPayments,
    transactions: data.transactions,
    previousTransactions: data.previousTransactions,
  },
  analyticsData: {
    revenueUsd: data.revenueUsd,
    revenueBdt: data.revenueBdt,
    previousUsd: data.previousUsd,
    previousBdt: data.previousBdt,
    // Records are purged after six months, so a comparison window
    // older than that would read as a fake zero.
    previousRetained: data.previousRetained !== false,
    trend: data.trend || [],
    paymentMethods: data.paymentMethods || [],
  },
  recentTransactions: data.recentTransactions || [],
});

/** Only the first load shows a skeleton; a range change dims the page in place. */
const RangeReport = ({ tab, errorTitle, fetchRange, toReport }) => {
  const Page = useMemo(() => getAdminTabPage(tab), [tab]);
  const { data, loading, error, range, setRange, retry } = useRangeAnalytics(tab, fetchRange);

  if (error) return <AdminLoadError title={errorTitle} onRetry={retry} />;
  if (!data) return <AdminPageSkeleton {...ADMIN_TAB_SKELETONS[tab]} />;

  return (
    <div className="animate-panel-in">
      <div aria-busy={loading} className={refreshing(loading)}>
        <Page
          {...toReport(data)}
          selectedRange={range}
          onRangeChange={setRange}
          isDataLoading={loading}
        />
      </div>
    </div>
  );
};

const UserAnalyticsTab = () => (
  <RangeReport
    tab="user-analytics"
    errorTitle="Could not load user analytics"
    fetchRange={fetchUserIntelligence}
    toReport={toUserReport}
  />
);

const RevenueAnalyticsTab = () => (
  <RangeReport
    tab="revenue-analytics"
    errorTitle="Could not load revenue analytics"
    fetchRange={fetchRevenueIntelligence}
    toReport={toRevenueReport}
  />
);

/** Tabs whose data is loaded here; every other tab renders straight from the registry. */
const TABS_WITH_REPORTS = {
  'user-analytics': UserAnalyticsTab,
  'revenue-analytics': RevenueAnalyticsTab,
};

/** Access control lives in ProtectedRoute, which only renders this for a verified admin. */
export default function AdminPanel() {
  const [isAddingPromo, setIsAddingPromo] = useState(false);
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [editingTest, setEditingTest] = useState(null);

  const location = useLocation();
  const navigate = useNavigate();
  // The URL is the single source of truth for sidebar navigation. Deriving this
  // during render prevents one stale frame of the previous tab after a menu click.
  const activeTab = resolveActiveTab(location.search);

  useEffect(() => scheduleIdle(preloadAllAdminTabs), []);

  // `action=create` opens the promo dialog; the tests tab handles its own.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') !== 'create') return;

    if (params.get('tab') === 'promo') setIsAddingPromo(true);
    params.delete('action');
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  }, [location.search, navigate, location.pathname]);

  const tabProps = {
    tests: { isCreatingTest, setIsCreatingTest, editingTest, setEditingTest },
    promo: { isAddingPromo, setIsAddingPromo },
  };
  const ActivePage = useMemo(
    () => TABS_WITH_REPORTS[activeTab] ?? getAdminTabPage(activeTab),
    [activeTab]
  );

  return (
    <AdminPageShell>
      <Suspense fallback={<AdminPageSkeleton {...ADMIN_TAB_SKELETONS[activeTab]} />}>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={activeTab}
            initial={ADMIN_PAGE_TRANSITION.initial}
            animate={ADMIN_PAGE_TRANSITION.animate}
            exit={ADMIN_PAGE_TRANSITION.exit}
            className="w-full"
          >
            <ActivePage {...tabProps[activeTab]} />
          </m.div>
        </AnimatePresence>
      </Suspense>
    </AdminPageShell>
  );
}
