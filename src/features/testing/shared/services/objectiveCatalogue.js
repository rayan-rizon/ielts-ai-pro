import { supabase } from '@/lib/supabase';
import { applyFreeMockAccess, getFreeMockSets } from '@/features/testing/mock/freeMockAccess';

const CATALOGUE_COLUMNS =
  'id,title,is_official_cambridge,cambridge_year,cambridge_test_number,test_type,test_format,is_active,total_questions,created_at,duration_minutes,access_tier';
const CATALOGUE_BATCH = 500;

function catalogueQuery(testType, columns, options) {
  return (
    supabase
      .from('library_passages')
      .select(columns, options)
      .eq('test_type', testType)
      .eq('is_active', true)
      // Cambridge papers first, our mock tests after them (see libraryOrder.js).
      .order('is_official_cambridge', { ascending: false })
      .order('created_at', { ascending: false, nullsFirst: false })
      .order('id', { ascending: true })
  );
}

// Free papers are few; one batch covers the order the quota's limit is cut from.
const FREE_ORDER_CAP = CATALOGUE_BATCH;

/** The newest `freeLimit` free papers' ids, newest first. */
async function newestFreeIds(testType, freeLimit) {
  const ids = new Set();

  for (let offset = 0; offset < freeLimit; offset += CATALOGUE_BATCH) {
    const end = Math.min(offset + CATALOGUE_BATCH, freeLimit);
    const { data, error } = await catalogueQuery(testType, 'id')
      .eq('access_tier', 'free')
      .range(offset, end - 1);
    if (error) throw error;
    for (const paper of data) ids.add(paper.id);
    if (data.length < end - offset) break;
  }

  return [...ids];
}

/**
 * Marks the first `freeLimit` papers of `freeOrder` as free starters and every
 * other paper as not. A negative limit (no allowance) leaves papers unmarked.
 */
export function tagFreeStarters(papers, freeOrder, freeLimit) {
  if (!(freeLimit >= 0) || !Array.isArray(papers)) return papers;
  const starters = new Set((freeOrder ?? []).slice(0, freeLimit));
  return papers.map((paper) => ({ ...paper, free_starter: starters.has(paper.id) }));
}

async function fetchStarterPage(testType, offset, end, freeLimit) {
  if (offset >= freeLimit) return { data: [], totalCount: 0 };

  const { data, count, error } = await catalogueQuery(testType, CATALOGUE_COLUMNS, {
    count: 'exact',
  })
    .eq('access_tier', 'free')
    .range(offset, Math.min(end, freeLimit) - 1);
  if (error) throw error;
  return {
    data: data.map((test) => ({ ...test, free_starter: true })),
    totalCount: Math.min(count ?? 0, freeLimit),
  };
}

export async function fetchObjectiveCatalogue(testType, options) {
  const [result, freeMockSets] = await Promise.all([
    fetchCataloguePage(testType, options),
    getFreeMockSets(options.user),
  ]);
  return { ...result, data: applyFreeMockAccess(result.data, freeMockSets) };
}

async function fetchCataloguePage(testType, { page, pageSize, starterOnly, freeLimit }) {
  const offset = (page - 1) * pageSize;
  const end = offset + pageSize;
  if (starterOnly) return fetchStarterPage(testType, offset, end, freeLimit);

  // The free papers' order comes back with every page, so the library can tag
  // free starters once the quota arrives instead of waiting for it first.
  const [result, freeOrder] = await Promise.all([
    catalogueQuery(testType, CATALOGUE_COLUMNS, { count: 'exact' }).range(offset, end - 1),
    newestFreeIds(testType, freeLimit >= 0 ? freeLimit : FREE_ORDER_CAP),
  ]);
  if (result.error) throw result.error;
  const tests = result.data ?? [];
  return {
    data: tagFreeStarters(tests, freeOrder, freeLimit),
    totalCount: result.count ?? 0,
    freeOrder,
  };
}
