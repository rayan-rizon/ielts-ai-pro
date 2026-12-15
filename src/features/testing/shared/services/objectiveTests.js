import { supabase } from '@/lib/supabase';
import { getSupabaseFunctionHeaders } from '@/lib/csrf';

// Reading and Listening are graded on the server, the same way the mobile app
// grades them. VITE_SERVER_SCORING_ENABLED=false in the build settings is the off
// switch: it brings back browser grading without a code change.
export const serverScoringEnabled = () => import.meta.env.VITE_SERVER_SCORING_ENABLED !== 'false';
// The database is in us-east-2. objective-tests makes several database calls
// per request, so it runs there (~500 ms instead of ~1,270 ms from Mumbai). The
// region goes in the query string: an x-region header fails the CORS preflight.
const OBJECTIVE_TESTS = 'objective-tests?forceFunctionRegion=us-east-2';
const revisions = new Map();
const pendingSaves = new Map();

const queues = new Map();

/**
 * Requests for one session go one at a time. Each carries the revision the last
 * answer returned, so a submit sent while a save was still in flight carried an
 * old revision and the server refused it (409 "changed in another tab").
 */
export function objectiveRequest(action, data) {
  const key = data?.sessionId;
  if (!key) return sendObjectiveRequest(action, data);
  const previous = queues.get(key) || Promise.resolve();
  const request = previous.catch(() => {}).then(() => sendObjectiveRequest(action, data));
  queues.set(key, request);
  const release = () => {
    if (queues.get(key) === request) queues.delete(key);
  };
  request.then(release, release);
  return request;
}

async function sendObjectiveRequest(action, data) {
  const fingerprint = action === 'save' ? JSON.stringify(data) : null;
  if (fingerprint && !pendingSaves.has(fingerprint))
    pendingSaves.set(fingerprint, crypto.randomUUID());
  const { data: result, error } = await supabase.functions.invoke(OBJECTIVE_TESTS, {
    headers: getSupabaseFunctionHeaders(),
    body: {
      action,
      ...data,
      expectedRevision: data.sessionId ? revisions.get(data.sessionId) : undefined,
      requestId: fingerprint ? pendingSaves.get(fingerprint) : undefined,
    },
  });
  if (error || result?.error) {
    const response = error?.context?.clone
      ? await error.context
          .clone()
          .json()
          .catch(() => null)
      : result;
    throw new Error(
      response?.error || 'Your test could not be saved. Keep this page open and try again.'
    );
  }
  if (action === 'submit' && typeof result?.result?.correctAnswers !== 'number')
    throw new Error('Your result is not ready. Please try again.');
  if (data.sessionId && Number.isInteger(result?.revision))
    revisions.set(data.sessionId, result.revision);
  if (fingerprint) pendingSaves.delete(fingerprint);
  return result;
}

export function objectiveMetadata(data = {}) {
  return Object.fromEntries(
    [
      'time_remaining',
      'audio_current_time',
      'highlights',
      'notes',
      'passageTimes',
      'answerChangeCounts',
      'actual_duration_seconds',
    ]
      .filter((key) => data[key] !== undefined)
      .map((key) => [key, data[key]])
  );
}
