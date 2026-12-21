import { supabase } from '@/lib/supabase';
import { applyFreeMockAccess, getFreeMockSets } from '@/features/testing/mock/freeMockAccess';

// ---------------------------------------------------------------------------
// Pure merge helpers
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
    qCounts[test.id] = test.total_questions || 3;
    durs[test.id] = test.duration_minutes || 15;
  });
  return { qCounts, durs };
}

// The cards read a handful of progress fields from a session. The full answers
// and content_data hold every transcript and feedback, and the list fetches
// every attempt for every test on the page, so only those fields are selected
// (see SESSION_COLUMNS) and put back in the shape the cards read.
const definedOnly = (fields) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value != null));

function toCardSession(s, passageId) {
  const v2State = definedOnly({
    status: s.v2_status,
    resumeExpiresAt: s.v2_resume_expires_at,
    expiresAt: s.v2_expires_at,
    questionCount: s.v2_question_count,
  });
  return {
    id: s.id,
    passage_id: passageId,
    is_completed: s.is_completed,
    score: s.score,
    answers: definedOnly({ currentQuestionIndex: s.current_question_index }),
    content_data: definedOnly({
      currentPart: s.current_part,
      speakingVersion: s.speaking_version,
      speakingV2State: Object.keys(v2State).length ? v2State : undefined,
    }),
    test_type: 'speaking',
    created_at: s.created_at,
  };
}

function deduplicateSessions(sessionsData) {
  const byPassage = {};
  // sessionsData is already sorted by created_at desc
  sessionsData.forEach((s) => {
    const passageId = s.passage_id || s.content_passage_id || s.content_id;
    if (passageId && !byPassage[passageId]) byPassage[passageId] = toCardSession(s, passageId);
  });
  return byPassage;
}

function mergeSessions(existingSessions, freshByPassage) {
  const freshArr = Object.values(freshByPassage);
  const newIds = new Set(freshArr.map((s) => s.passage_id));
  return [...(existingSessions || []).filter((s) => !newIds.has(s.passage_id)), ...freshArr];
}

// ---------------------------------------------------------------------------
// Supabase fetchers
// ---------------------------------------------------------------------------

function safeArray(arr) {
  return Array.isArray(arr) ? arr : [];
}

function safeObject(obj) {
  return obj && typeof obj === 'object' ? obj : {};
}

async function fetchPassages(user, offset, pageSize) {
  const [result, freeMockSets] = await Promise.all([
    queryPassages(offset, pageSize),
    getFreeMockSets(user),
  ]);
  return { ...result, data: applyFreeMockAccess(result.data, freeMockSets) };
}

function queryPassages(offset, pageSize) {
  return supabase
    .from('passages')
    .select(
      'id, title, is_official_cambridge, cambridge_year, cambridge_test_number, test_type, test_format, is_active, total_questions, created_at, duration_minutes, access_tier',
      { count: 'exact' }
    )
    .eq('test_type', 'speaking')
    .eq('is_active', true)
    .order('is_official_cambridge', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + pageSize - 1);
}

const SESSION_COLUMNS = [
  'id',
  'passage_id',
  'is_completed',
  'score',
  'created_at',
  'completed_at',
  'content_passage_id:content_data->>passage_id',
  'content_id:content_data->>id',
  'current_part:content_data->currentPart',
  'speaking_version:content_data->>speakingVersion',
  'v2_status:content_data->speakingV2State->>status',
  'v2_resume_expires_at:content_data->speakingV2State->>resumeExpiresAt',
  'v2_expires_at:content_data->speakingV2State->>expiresAt',
  'v2_question_count:content_data->speakingV2State->questionCount',
  'current_question_index:answers->currentQuestionIndex',
].join(', ');

async function fetchUserSessions(user, passageIds) {
  if (!user || passageIds.length === 0) return [];
  const { data, error } = await supabase
    .from('test_sessions')
    .select(SESSION_COLUMNS)
    .eq('user_id', user.id)
    .eq('test_type', 'speaking')
    .in('passage_id', passageIds)
    .order('created_at', { ascending: false });
  return !error && data ? data : [];
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

function getExistingField(existingData, field) {
  return existingData ? existingData[field] : null;
}

function mergeAllPassages(existingData, testsData) {
  return existingData ? [...existingData.passages, ...safeArray(testsData)] : safeArray(testsData);
}

export async function fetchSpeakingData(user, page = 1, pageSize = 32, existingData = null) {
  const offset = (page - 1) * pageSize;

  // Taken counts do not depend on the page of passages: ask for both at once.
  const [passagesResult, takenCountsResult] = await Promise.all([
    fetchPassages(user, offset, pageSize),
    supabase.rpc('get_test_taken_counts', { type_filter: 'speaking' }),
  ]);
  const { data: testsData, count: totalCount, error: passageError } = passagesResult;
  if (passageError) {
    console.error('Error fetching passages:', passageError);
  }

  const passageIds = testsData ? testsData.map((t) => t.id) : [];
  const sessionsData = await fetchUserSessions(user, passageIds);
  const sessionsByPassage = deduplicateSessions(sessionsData);

  const prevCounts = getExistingField(existingData, 'testCounts');
  const takenData = takenCountsResult ? takenCountsResult.data : null;
  const testCounts = mergeTakenCounts(safeObject(prevCounts), safeArray(takenData));

  const prevQCounts = getExistingField(existingData, 'questionCounts');
  const prevDurs = getExistingField(existingData, 'durations');
  const { qCounts, durs } = mergeTestMeta(
    safeObject(prevQCounts),
    safeObject(prevDurs),
    safeArray(testsData)
  );

  const allPassages = mergeAllPassages(existingData, testsData);
  const allSessions = mergeSessions(getExistingField(existingData, 'sessions'), sessionsByPassage);

  const total = totalCount || 0;
  return {
    passages: allPassages,
    sessions: allSessions,
    testCounts,
    questionCounts: qCounts,
    durations: durs,
    currentUser: user,
    totalCount: total,
    currentPage: page,
    hasMore: allPassages.length < total,
  };
}
