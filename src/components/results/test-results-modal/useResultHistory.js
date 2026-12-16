import { useQuery } from '@tanstack/react-query';
import { fetchRecentResultSessions } from '@/services/premiumAnalysisService';

/**
 * The learner's earlier attempts in this module. Both tabs read it through the
 * same key, so it loads once. Attempt history is a paid reading, so free
 * learners never request it.
 */
export function useResultHistory({ isPremium, userId, testType, sessionId }) {
  const query = useQuery({
    queryKey: ['premium-analysis-history', userId, testType, sessionId || 'legacy'],
    queryFn: () => fetchRecentResultSessions({ userId, testType, sessionId }),
    enabled: Boolean(isPremium && userId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  // A disabled query still returns what is in memory from before a plan ended.
  return { ...query, data: isPremium ? query.data : undefined };
}
