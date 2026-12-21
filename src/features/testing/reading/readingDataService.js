import { supabase } from '@/lib/supabase';
import { markPartlyPractised } from '../shared/services/practiceExposure';
import { fetchObjectiveCatalogue } from '../shared/services/objectiveCatalogue';

// ---------------------------------------------------------------------------
// Supabase query helpers
// ---------------------------------------------------------------------------

async function fetchUserSessions(user, passageIds) {
  if (!user || passageIds.length === 0) return [];
  const { data, error } = await supabase.rpc('get_learner_latest_sessions', {
    p_user_id: user.id,
    p_test_type: 'reading',
    p_passage_ids: passageIds,
  });
  if (error) throw error;
  return data || [];
}

async function fetchTakenCounts() {
  const { data } = await supabase.rpc('get_test_taken_counts', { type_filter: 'reading' });
  return data || [];
}

// ---------------------------------------------------------------------------
// Session normalisation
// ---------------------------------------------------------------------------

function countResponses(userResponses) {
  return userResponses ? Object.keys(userResponses).length : 0;
}

/** Computes the progress percentage for a raw session row. */
function computeSessionProgress(s) {
  if (s.progress_percentage) return s.progress_percentage;
  if (s.completed_questions != null) {
    return Math.round((s.completed_questions / (s.content_data?.total_questions || 40)) * 100);
  }
  if (!s.user_responses) return 0;
  const total = s.content_data?.total_questions || 40;
  return Math.round((Object.keys(s.user_responses).length / total) * 100);
}

/** Normalises a raw DB session row into the shape the UI expects. */
function normaliseSession(s) {
  const pId = s.passage_id;
  return {
    id: s.id,
    passage_id: pId,
    is_completed: s.is_completed,
    score: s.score,
    paired_room_id: s.paired_room_id || s.content_data?.paired_room_id || null,
    progress: computeSessionProgress(s),
    content_data: s.content_data || { passage_id: pId },
    user_responses: s.user_responses || {},
    completed_questions: s.is_completed
      ? 40
      : (s.completed_questions ?? countResponses(s.user_responses)),
    created_at: s.created_at,
    completed_at: s.completed_at,
  };
}

/** Picks the latest session per passage and normalises its shape. */
function buildSessionsByPassage(sessionsData) {
  const sorted = [...sessionsData].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const map = {};
  sorted.forEach((s) => {
    if (!s.passage_id || map[s.passage_id]) return;
    map[s.passage_id] = normaliseSession(s);
  });
  return map;
}

// ---------------------------------------------------------------------------
// Merge helpers (pure)
// ---------------------------------------------------------------------------

function mergeTakenCounts(existing, freshRows) {
  const result = { ...existing };
  freshRows.forEach((item) => {
    if (item.passage_id) result[item.passage_id] = item.taken_count;
  });
  return result;
}

function mergeTestMeta(existingQCounts, existingDurs, testsData) {
  const qCounts = { ...existingQCounts };
  const durs = { ...existingDurs };
  testsData.forEach((test) => {
    qCounts[test.id] = test.total_questions || 40;
    durs[test.id] = 60; // IELTS reading standard
  });
  return { qCounts, durs };
}

function mergePassages(existingPassages, newPassages) {
  if (!existingPassages) return newPassages;
  return [...existingPassages, ...newPassages];
}

function mergeSessions(existingSessions, sessionsByPassage) {
  const newEntries = Object.values(sessionsByPassage);
  if (!existingSessions) return newEntries;
  return [...existingSessions.filter((s) => !sessionsByPassage[s.passage_id]), ...newEntries];
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetches all data required by the Reading page for a given page/pageSize.
 * Returns a merged snapshot that can be passed back as `existingData` for
 * subsequent "load more" calls.
 */
export async function fetchReadingData(
  user,
  { page = 1, pageSize = 32, existingData = null, starterOnly = false, freeLimit = -1 } = {}
) {
  // Attempts need the page's papers, but not the taken counts: they start as
  // soon as the catalogue arrives, while the counts may still be loading.
  const catalogue = fetchObjectiveCatalogue('reading', {
    page,
    pageSize,
    starterOnly,
    freeLimit,
    user,
  });
  const [{ data: testsData, totalCount, freeOrder }, takenCountsData, rawSessions] =
    await Promise.all([
      catalogue,
      fetchTakenCounts(),
      catalogue.then(({ data }) =>
        fetchUserSessions(
          user,
          data.map((t) => t.id)
        )
      ),
    ]);
  const sessionsByPassage = buildSessionsByPassage(rawSessions);

  const prior = existingData || {};
  const testCounts = mergeTakenCounts(prior.testCounts || {}, takenCountsData);
  const { qCounts, durs } = mergeTestMeta(
    prior.questionCounts || {},
    prior.durations || {},
    testsData
  );
  const allSessions = mergeSessions(prior.sessions, sessionsByPassage);
  const allPassages = mergePassages(prior.passages, await markPartlyPractised(testsData, user));

  return {
    passages: allPassages,
    sessions: allSessions,
    testCounts,
    questionCounts: qCounts,
    durations: durs,
    currentUser: user,
    totalCount,
    freeOrder: freeOrder ?? prior.freeOrder ?? [],
    currentPage: page,
    hasMore: allPassages.length < totalCount,
  };
}
