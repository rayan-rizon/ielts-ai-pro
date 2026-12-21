import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { buildResultRecommendations } from './resultRecommendations';

const STALE_TIME = 5 * 60 * 1000;
const EMPTY_LIST = Object.freeze([]);

// The recommendations read only these parts of a result. A whole Reading or
// Listening result document is ~30 kB (every question and answer) against
// under 1 kB of these, so the rest is never downloaded.
const EVIDENCE_KEYS = [
  'criteriaScores',
  'finalEvaluation',
  'ai_feedbacks',
  'detailedFeedback',
  'typeStats',
  'title',
  'topic',
  'testTitle',
];

const SESSION_COLUMNS = [
  'id, test_type, module, score, band_score, completed_at, evaluated_at, is_completed',
  'evaluation_status, evaluation_version, passage:passages(title, cambridge_title, test_format)',
  ...EVIDENCE_KEYS.map((key) => `${key}:content_data->${key}`),
].join(', ');

// Put the selected parts back where buildResultRecommendations reads them.
function withEvidence(row) {
  const session = { ...row };
  const content = {};
  EVIDENCE_KEYS.forEach((key) => {
    if (session[key] != null) content[key] = session[key];
    delete session[key];
  });
  return { ...session, content_data: content };
}

export async function fetchRecommendationSessions(userId) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('test_sessions')
    .select(SESSION_COLUMNS)
    .eq('user_id', userId)
    .eq('is_completed', true)
    .order('completed_at', { ascending: false })
    .limit(12);
  if (error) throw error;
  return (data || []).map(withEvidence);
}

export function useResultRecommendations({
  user,
  grammarSkills = EMPTY_LIST,
  completedGrammarSlugs = EMPTY_LIST,
  completedVocabularySlugs = EMPTY_LIST,
  grammarGuides = EMPTY_LIST,
  vocabularyKits = EMPTY_LIST,
} = {}) {
  const userId = user?.id;
  const query = useQuery({
    queryKey: ['resultRecommendations', 'sessions', userId],
    queryFn: () => fetchRecommendationSessions(userId),
    enabled: Boolean(userId),
    staleTime: STALE_TIME,
    retry: 1,
  });

  const model = useMemo(
    () =>
      buildResultRecommendations({
        sessions: query.data || [],
        targetBand: user?.target_band_score,
        grammarSkills,
        completedGrammarSlugs,
        completedVocabularySlugs,
        grammarGuides,
        vocabularyKits,
      }),
    [
      completedGrammarSlugs,
      completedVocabularySlugs,
      grammarGuides,
      grammarSkills,
      query.data,
      user?.target_band_score,
      vocabularyKits,
    ]
  );

  return {
    ...model,
    isLoading: Boolean(userId) && query.isLoading,
    error: query.error || null,
  };
}
