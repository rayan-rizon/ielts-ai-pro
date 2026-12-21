// ---------------------------------------------------------------------------
// Speaking Filter Utilities
// ---------------------------------------------------------------------------
import { resolveSpeakingAttemptState } from './speakingCardHelpers';
import { officialFirstNewest } from '../shared/utils/libraryOrder';

const TAB_MATCHERS = {
  all: () => true,
  // Matches the page's tab id, like the Reading, Listening and Writing filters.
  'in-progress': (latestSession) => {
    return resolveSpeakingAttemptState(latestSession).isResuming;
  },
  cambridge: (latestSession, test) => !!test.is_official_cambridge,
};

function matchesTab(test, latestSession, activeTab) {
  const matcher = TAB_MATCHERS[activeTab];
  if (matcher) return matcher(latestSession, test);
  return test.test_type === activeTab;
}

function matchesSearch(test, query) {
  if (!query) return true;
  return (test.title || '').toLowerCase().includes(query);
}

export function filterSpeakingTests(passages, sessions, activeTab, searchQuery) {
  const query = searchQuery.toLowerCase();
  return passages
    .filter((test) => {
      const testSession = sessions.find((s) => s.passage_id === test.id);
      const session = resolveSpeakingAttemptState(testSession).isResuming ? testSession : undefined;
      return matchesTab(test, session, activeTab) && matchesSearch(test, query);
    })
    .sort(officialFirstNewest);
}
