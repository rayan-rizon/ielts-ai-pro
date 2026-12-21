import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: mocks.rpc },
}));

import { AnalyticsService } from '@/features/admin/services/AnalyticsService';

const overview = { kpis: { signups: { value: 12 }, active: { value: 999 } } };
const activeUsers = {
  value: 42,
  prev: null,
  today: 8,
  last30Days: 120,
  comparisonReady: false,
  comparisonBasis: 'daily_activity_history',
};
const actions = [{ key: 'pending-payment' }];
const OVERVIEW_RPCS = [
  'get_admin_overview_with_signup_sources',
  'get_admin_active_users',
  'get_admin_overview_actions',
];
const notDeployed = { data: null, error: { code: 'PGRST202', message: 'not found' } };

// Answers each RPC by name, in call order per name. The two cost reads run in
// the same round trip and default to "not deployed" so they add nothing.
const answerInOrder = (replies) => {
  const queues = Object.fromEntries(
    Object.entries(replies).map(([name, list]) => [name, [...list]])
  );
  mocks.rpc.mockImplementation(async (name) => queues[name]?.shift() ?? notDeployed);
};
const overviewCalls = () => mocks.rpc.mock.calls.filter(([name]) => OVERVIEW_RPCS.includes(name));

describe('AnalyticsService.getOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(globalThis, 'setTimeout').mockImplementation((callback) => {
      callback();
      return 0;
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('uses retryable GET RPCs for the read-only overview snapshot', async () => {
    answerInOrder({
      get_admin_overview_with_signup_sources: [{ data: overview, error: null }],
      get_admin_active_users: [{ data: activeUsers, error: null }],
      get_admin_overview_actions: [{ data: actions, error: null }],
    });

    await expect(AnalyticsService.getOverview(30)).resolves.toEqual({
      ...overview,
      kpis: { ...overview.kpis, active: activeUsers },
      actions,
      platformUsage: null,
    });

    expect(mocks.rpc).toHaveBeenNthCalledWith(
      1,
      'get_admin_overview_with_signup_sources',
      { p_days: 30 },
      { get: true }
    );
    expect(mocks.rpc).toHaveBeenNthCalledWith(
      2,
      'get_admin_active_users',
      { p_days: 30 },
      { get: true }
    );
    expect(mocks.rpc).toHaveBeenNthCalledWith(3, 'get_admin_overview_actions', undefined, {
      get: true,
    });
  });

  it('recovers from a transient Supabase transport failure', async () => {
    const transportError = { message: 'FetchError: TypeError: Load failed', code: '' };
    answerInOrder({
      get_admin_overview_with_signup_sources: [
        { data: null, error: transportError },
        { data: overview, error: null },
      ],
      get_admin_active_users: [{ data: activeUsers, error: null }],
      get_admin_overview_actions: [{ data: actions, error: null }],
    });

    await expect(AnalyticsService.getOverview()).resolves.toEqual({
      ...overview,
      kpis: { ...overview.kpis, active: activeUsers },
      actions,
      platformUsage: null,
    });
    // The successful action-queue read is retained; only the failed overview
    // read is retried.
    expect(overviewCalls()).toHaveLength(4);
  });

  it('keeps the overview usable before the activity-history migration is available', async () => {
    const missingFunction = { message: 'Function not found in schema cache', code: 'PGRST202' };
    answerInOrder({
      get_admin_overview_with_signup_sources: [{ data: overview, error: null }],
      get_admin_active_users: [{ data: null, error: missingFunction }],
      get_admin_overview_actions: [{ data: actions, error: null }],
    });

    await expect(AnalyticsService.getOverview()).resolves.toEqual({
      ...overview,
      kpis: {
        ...overview.kpis,
        active: {
          value: 999,
          comparisonReady: false,
          comparisonBasis: 'legacy_latest_only',
        },
      },
      actions,
      platformUsage: null,
    });
  });

  it('does not retry a real RPC error', async () => {
    const accessError = { message: 'Access denied', code: 'P0001' };
    answerInOrder({
      get_admin_overview_with_signup_sources: [{ data: null, error: accessError }],
      get_admin_active_users: [{ data: activeUsers, error: null }],
      get_admin_overview_actions: [{ data: actions, error: null }],
    });

    await expect(AnalyticsService.getOverview()).rejects.toBe(accessError);
    expect(overviewCalls()).toHaveLength(3);
  });

  it('reads both AI cost additions in the same round trip as the overview', async () => {
    let releaseOverview;
    const overviewPending = new Promise((resolve) => {
      releaseOverview = () => resolve({ data: overview, error: null });
    });
    mocks.rpc.mockImplementation(async (name) => {
      if (name === 'get_admin_overview_with_signup_sources') return overviewPending;
      if (name === 'get_admin_active_users') return { data: activeUsers, error: null };
      if (name === 'get_admin_overview_actions') return { data: actions, error: null };
      return notDeployed;
    });

    const result = AnalyticsService.getOverview(7);
    await Promise.resolve();
    const started = mocks.rpc.mock.calls.map(([name]) => name);
    expect(started).toEqual(
      expect.arrayContaining(['get_report_assist_cost', 'get_speaking_turn_cost'])
    );
    releaseOverview();
    await expect(result).resolves.toMatchObject({ actions });
  });
});

describe('report help costs in AI spend', () => {
  const priced = { kpis: { aiCost: { usd: 1.5, prevUsd: 1, perActiveUser: 0.01 }, active: {} } };
  const answer = (costReply) =>
    mocks.rpc.mockImplementation(async (name) => {
      if (name === 'get_report_assist_cost') return costReply;
      if (name === 'get_speaking_turn_cost') return { data: null, error: { code: 'PGRST202' } };
      if (name === 'get_admin_overview_with_signup_sources') return { data: priced, error: null };
      if (name === 'get_admin_active_users') return { data: activeUsers, error: null };
      return { data: actions, error: null };
    });

  beforeEach(() => vi.clearAllMocks());

  it('adds translation and band comparison costs for both periods', async () => {
    answer({ data: { usd: 0.25, prevUsd: 0.1, calls: 40 }, error: null });
    const { kpis } = await AnalyticsService.getOverview(30);
    expect(kpis.aiCost).toEqual({
      usd: 1.75,
      prevUsd: 1.1,
      perActiveUser: 0.01,
      reportHelpUsd: 0.25,
      reportHelpCalls: 40,
    });
    expect(mocks.rpc).toHaveBeenCalledWith('get_report_assist_cost', { p_days: 30 }, { get: true });
  });

  it('shows the usual figure if the cost function is not there yet', async () => {
    answer({ data: null, error: { code: 'PGRST202', message: 'not found' } });
    const { kpis } = await AnalyticsService.getOverview(30);
    expect(kpis.aiCost).toEqual(priced.kpis.aiCost);
  });
});

describe('live Speaking turn costs in AI spend', () => {
  const overview = {
    kpis: {
      aiCost: { usd: 0.4, prevUsd: 0.5, perActiveUser: 0.004 },
      active: { value: 100 },
      paying: { total: 5 },
    },
    economics: {
      costPerCompletedTest: 0.02,
      costPerPayingUser: 0.08,
      completedTests: 20,
      costCoverage: 81,
    },
  };
  const turnCost = {
    usd: 0.11,
    prevUsd: 0.01,
    customerUsd: 0.1,
    turns: 143,
    providerCalls: 400,
    unpricedCalls: 12,
    prevProviderCalls: 300,
    prevUnpricedCalls: 60,
  };
  const answer = (reply) =>
    mocks.rpc.mockImplementation(async (name) => {
      if (name === 'get_speaking_turn_cost') return reply;
      if (name === 'get_report_assist_cost') return { data: null, error: { code: 'PGRST202' } };
      if (name === 'get_admin_overview_with_signup_sources') return { data: overview, error: null };
      if (name === 'get_admin_active_users') return { data: activeUsers, error: null };
      return { data: actions, error: null };
    });

  beforeEach(() => vi.clearAllMocks());

  it('adds turns to every AI cost on the page', async () => {
    answer({ data: turnCost, error: null });
    const { kpis, economics } = await AnalyticsService.getOverview(7);
    expect(kpis.aiCost).toEqual({
      usd: 0.51,
      prevUsd: 0.51,
      perActiveUser: 0.005,
      speakingTurnUsd: 0.11,
      speakingTurns: 143,
      providerCalls: 400,
      unpricedCalls: 12,
      previousIncomplete: true,
    });
    expect(economics).toMatchObject({
      costPerCompletedTest: 0.025,
      costPerPayingUser: 0.1,
      costCoverage: 97,
    });
  });

  it('trusts the trend once the previous period is priced', async () => {
    answer({ data: { ...turnCost, prevUnpricedCalls: 5 }, error: null });
    const { kpis } = await AnalyticsService.getOverview(7);
    expect(kpis.aiCost.previousIncomplete).toBe(false);
  });

  it('keeps the usual figures if the function is not there yet', async () => {
    answer({ data: null, error: { code: 'PGRST202', message: 'not found' } });
    const result = await AnalyticsService.getOverview(7);
    expect(result.kpis.aiCost).toEqual(overview.kpis.aiCost);
    expect(result.economics).toEqual(overview.economics);
  });
});
