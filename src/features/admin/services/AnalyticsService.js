import { supabase } from '@/lib/supabase';
import { readAdminRpc } from './adminReadRpc';
import { addReportHelpCost, readReportHelpCost } from './reportHelpCost';
import { addSpeakingTurnCost, readSpeakingTurnCost } from './speakingTurnCost';

const getActiveUsers = async (days) => {
  try {
    return await readAdminRpc(supabase, 'get_admin_active_users', { p_days: days });
  } catch (error) {
    // Keep mixed-version local/preview environments usable while the migration rolls out.
    if (error?.code === 'PGRST202') return null;
    throw error;
  }
};

const getOverviewSnapshot = async (days) => {
  // Mark these reads as GET requests. Besides documenting their idempotency,
  // this enables Supabase's built-in retry support for transient fetch errors.
  // One round trip. The two cost reads only add to the overview's AI cost and
  // never reject, so they run alongside it instead of after it.
  const [overviewResult, activeUsersResult, actionResult, reportHelpCost, speakingTurnCost] =
    await Promise.all([
      readAdminRpc(supabase, 'get_admin_overview_with_signup_sources', { p_days: days }),
      getActiveUsers(days),
      readAdminRpc(supabase, 'get_admin_overview_actions'),
      readReportHelpCost(days),
      readSpeakingTurnCost(days),
    ]);

  const activeUsers = activeUsersResult || {
    value: overviewResult?.kpis?.active?.value ?? overviewResult?.kpis?.active?.wau ?? 0,
    comparisonReady: false,
    comparisonBasis: 'legacy_latest_only',
  };

  const overview = addSpeakingTurnCost(
    { ...overviewResult, kpis: addReportHelpCost(overviewResult?.kpis, reportHelpCost) },
    speakingTurnCost
  );

  return {
    ...overview,
    kpis: {
      ...overview.kpis,
      active: activeUsers,
    },
    actions: actionResult || [],
    platformUsage: activeUsersResult?.platform || null,
  };
};

export const AnalyticsService = {
  /**
   * Admin landing-page snapshot: KPIs with prior-period deltas, the activation
   * funnel, the action queue, daily trend and module engagement — one round
   * trip, aggregated in Postgres rather than by pulling every row to the client.
   */
  async getOverview(days = 7) {
    try {
      return await getOverviewSnapshot(days);
    } catch (error) {
      console.error('Error fetching admin overview:', error);
      throw error;
    }
  },

  /** Range-aware acquisition, activation, and practice metrics for admins. */
  async getUserIntelligence(dateRange = '30d') {
    const { data, error } = await supabase.rpc('get_admin_analytics_intelligence', {
      p_range: dateRange,
    });

    if (error) {
      console.error('Error fetching dashboard stats:', error);
      throw error;
    }

    return data;
  },

  /** Range-aware settled revenue and renewal-risk metrics for admins. */
  async getRevenueIntelligence(dateRange = '30d') {
    const { data, error } = await supabase.rpc('get_revenue_intelligence', {
      p_range: dateRange,
    });

    if (error) {
      console.error('Error fetching revenue analytics:', error);
      throw error;
    }

    return data;
  },
};
