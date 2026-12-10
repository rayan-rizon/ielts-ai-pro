/**
 * A mock test is an original (non-Cambridge) paper in `library_passages` whose
 * title names it a "Mock Test", the name the ielts-mock-author gate gives it.
 * Only active papers are listed: a draft stays hidden until an admin switches
 * it to Active in the test editor, and then it appears on /mock-tests.
 *
 * Papers with the same number ("Listening Mock Test 2", "Reading Mock Test 2",
 * …) form one full mock set, shown as one card like a Cambridge test.
 */
export const MOCK_MODULES = ['listening', 'reading', 'writing', 'speaking'];
export const MOCK_MODULE_ORDER = ['reading', 'listening', 'writing', 'speaking'];

export const MOCK_MODULE_LABELS = {
  reading: { label: 'Reading', short: 'R', url: '/reading-test' },
  listening: { label: 'Listening', short: 'L', url: '/listening-test' },
  writing: { label: 'Writing', short: 'W', url: '/writing-task?taskId=' },
  speaking: { label: 'Speaking', short: 'S', url: '/speaking-test' },
};

export function getModuleHref(type, paper) {
  const meta = MOCK_MODULE_LABELS[type];
  return type === 'writing' ? `${meta.url}${paper.id}` : `${meta.url}/${paper.id}`;
}
const MOCK_TITLE_PATTERN = '%mock test%';
const MOCK_NUMBER = /mock test\s*(\d+)/i;

/** True when a paper is listed on /mock-tests once it is active. */
export function isMockPaper(test) {
  return (
    !!test &&
    !test.is_official_cambridge &&
    MOCK_MODULES.includes(test.test_type) &&
    /mock test/i.test(String(test.title || ''))
  );
}

/** Narrows a passages / library_passages query to mock papers, the same rule as isMockPaper. */
export function onlyMocks(query) {
  return query.eq('is_official_cambridge', false).ilike('title', MOCK_TITLE_PATTERN);
}

/** The set number in a mock title, or null when the title carries none. */
export function mockSetNumber(title) {
  const match = MOCK_NUMBER.exec(String(title || ''));
  return match ? Number(match[1]) : null;
}

/** A set is Free when every paper in it is Free; one Pro paper makes it a Pro set. */
function setTier(modules) {
  return Object.values(modules).every((p) => (p.access_tier || 'free') === 'free') ? 'free' : 'pro';
}

/**
 * Groups mock papers into numbered sets, lowest number first, in the shape the
 * Cambridge kit grid reads: { key, title, number, tier, modules: { reading, … } }.
 */
export function groupMockSets(papers) {
  const sets = new Map();
  for (const paper of papers || []) {
    const number = mockSetNumber(paper.title);
    if (!isMockPaper(paper) || number == null) continue;
    if (!sets.has(number)) {
      sets.set(number, {
        key: `mock-${number}`,
        title: `IELTS Mock Test ${number}`,
        number,
        modules: {},
      });
    }
    const set = sets.get(number);
    if (!set.modules[paper.test_type]) set.modules[paper.test_type] = paper;
  }
  return [...sets.values()]
    .map((set) => ({ ...set, tier: setTier(set.modules) }))
    .sort((a, b) => a.number - b.number);
}
