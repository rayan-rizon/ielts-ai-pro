import { useState, useMemo } from 'react';
import { AnalyticsService } from '@/features/admin/services/AnalyticsService';
import { useAdminQuery, usePrefetchAdminQuery } from '@/hooks/admin/useAdminQuery';
import { SERVICE_STATUS_QUERY } from './ServiceStatusStrip';
import { AdminOverviewSections } from './overview/AdminOverviewSections';
import { ADMIN_TAB_SKELETONS } from '@/features/admin/adminTabs';
import { AdminLoadError } from './ui/AdminLoadError';
import { AdminPageSkeleton, refreshing } from './ui/primitives';

const BANGLADESH_UTC_OFFSET_HOURS = 6;

const normalizeHourlyActivity = (data) =>
  (data?.hourly || [])
    .map((entry) => ({
      ...entry,
      hour:
        data?.hourTimezone === 'Asia/Dhaka'
          ? entry.hour
          : (entry.hour + BANGLADESH_UTC_OFFSET_HOURS) % 24,
    }))
    .sort((left, right) => left.hour - right.hour);

const AdminOverview = () => {
  const [days, setDays] = useState(7);
  const { data, error, isFetching, refetch } = useAdminQuery(['overview', days], () =>
    AnalyticsService.getOverview(days)
  );
  // The status strip renders inside the overview; start its read now so it
  // does not wait for the overview to arrive first.
  usePrefetchAdminQuery(SERVICE_STATUS_QUERY.key, SERVICE_STATUS_QUERY.load);
  const loading = isFetching;
  const load = () => {
    void refetch();
  };

  const { dateLabel, greeting } = useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    return {
      dateLabel: now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }),
      greeting: hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening',
    };
  }, []);

  const hourly = useMemo(() => normalizeHourlyActivity(data), [data]);
  const maxHourly = useMemo(
    () => hourly.reduce((maximum, entry) => Math.max(maximum, entry.sessions), 0),
    [hourly]
  );
  const peakHour = useMemo(
    () => (maxHourly ? (hourly.find((entry) => entry.sessions === maxHourly)?.hour ?? null) : null),
    [hourly, maxHourly]
  );

  if (error) {
    return (
      <AdminLoadError
        title="Could not load the overview"
        message={error.message || 'Unable to load overview'}
        onRetry={load}
      />
    );
  }
  if (!data) return <AdminPageSkeleton {...ADMIN_TAB_SKELETONS.overview} />;

  // While another window loads, the previous figures stay on screen, dimmed.
  // Their labels come from `data.windowDays`, so they never claim the new window.
  return (
    <div className="animate-panel-in">
      <div aria-busy={loading} className={refreshing(loading)}>
        <AdminOverviewSections
          data={data}
          days={days}
          dateLabel={dateLabel}
          greeting={greeting}
          onDaysChange={setDays}
          hourly={hourly}
          maxHourly={maxHourly}
          peakHour={peakHour}
        />
      </div>
    </div>
  );
};

export default AdminOverview;
