import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  LayoutGrid,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { supabase } from '@/lib/supabase';
import DocumentHead from '@/components/shared/DocumentHead';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useDataQuery } from '@/hooks/useDataQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { Empty, MUTED, NUM, PANEL, Pill, TITLE } from '@/features/dashboard/components/primitives';
import { hasContentAccess, hasPaidAccess } from '@/features/subscription/config/contentAccess';
import { mapUserSessions } from '@/features/testing/shared/pages/CambridgeTests';
import {
  getModuleHref,
  groupMockSets,
  MOCK_MODULE_LABELS,
  MOCK_MODULE_ORDER,
  MOCK_MODULES,
  onlyMocks,
} from './mockLibrary';
import MockTestCard from './MockTestCard';
import { applyFreeMockAccess, getFreeMockSets } from './freeMockAccess';
import MockLibraryControls from './MockLibraryControls';

const ALL_TAB = { id: 'all', label: 'All sets', icon: LayoutGrid };
const AVAILABLE_TAB = { id: 'available', label: 'Available', icon: Unlock };
const IN_PROGRESS_TAB = { id: 'in-progress', label: 'In progress', icon: Clock };
const COMPLETED_TAB = { id: 'completed', label: 'Completed', icon: CheckCircle2 };

async function fetchMockSets(user) {
  const userId = user?.id;
  const [papers, sessions, freeMockSets] = await Promise.all([
    onlyMocks(
      supabase
        .from('library_passages')
        .select('id, title, test_type, access_tier, is_official_cambridge')
        .eq('is_active', true)
        .in('test_type', MOCK_MODULES)
    ),
    userId
      ? supabase
          .from('test_sessions')
          .select('id, passage_id, is_completed, score, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [] }),
    getFreeMockSets(user),
  ]);
  if (papers.error) throw papers.error;
  // Sessions arrive oldest first, so the newest attempt per paper wins the map.
  return {
    sets: groupMockSets(applyFreeMockAccess(papers.data, freeMockSets)),
    sessions: mapUserSessions(sessions.data || []),
  };
}

function getSetProgressFlags(set, sessions) {
  let available = 0;
  let completed = 0;
  let inProgress = 0;

  for (const type of MOCK_MODULE_ORDER) {
    const paper = set.modules[type];
    if (!paper) continue;
    available += 1;
    const session = sessions[paper.id];
    if (session?.is_completed) completed += 1;
    else if (session) inProgress += 1;
  }

  return {
    isCompleted: available > 0 && completed === available,
    isInProgress: inProgress > 0 || (completed > 0 && completed < available),
  };
}

function computeLibrarySummary(sets, sessions, user, isAdmin) {
  let availableCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let latestResume = null;

  for (const set of sets) {
    const unlocked = isAdmin || hasContentAccess(user, set.tier);
    if (unlocked) availableCount += 1;

    const flags = getSetProgressFlags(set, sessions);
    if (flags.isCompleted) completedCount += 1;
    else if (flags.isInProgress) inProgressCount += 1;

    for (const type of MOCK_MODULE_ORDER) {
      const paper = set.modules[type];
      if (!paper) continue;
      const session = sessions[paper.id];
      if (!session || session.is_completed) continue;
      const ts = session.created_at ? Date.parse(session.created_at) : 0;
      if (!latestResume || ts >= latestResume.ts) {
        latestResume = {
          ts,
          href: getModuleHref(type, paper),
          label: `${MOCK_MODULE_LABELS[type].label} · Set ${String(set.number).padStart(2, '0')}`,
        };
      }
    }
  }

  return {
    counts: {
      all: sets.length,
      available: availableCount,
      'in-progress': inProgressCount,
      completed: completedCount,
    },
    latestResume,
  };
}

function filterSets(sets, sessions, tab, search, user, isAdmin) {
  const query = search.trim().toLowerCase();
  return sets.filter((set) => {
    const unlocked = isAdmin || hasContentAccess(user, set.tier);
    const flags = getSetProgressFlags(set, sessions);
    const matchesTab =
      tab === 'all' ||
      (tab === 'available' && unlocked) ||
      (tab === 'in-progress' && flags.isInProgress) ||
      (tab === 'completed' && flags.isCompleted);
    if (!matchesTab) return false;
    if (!query) return true;
    return set.title.toLowerCase().includes(query);
  });
}

function MockCardSkeleton() {
  return (
    <div className={cn(PANEL, 'flex h-[268px] flex-col p-3.5 sm:p-4')}>
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-10 w-10 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-3 w-24 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="mt-3.5 grid grow grid-cols-2 content-start gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 rounded-lg" />
        ))}
      </div>
      <div className="mt-3.5 space-y-2 border-t border-[#eceafa] pt-3 dark:border-white/[0.07]">
        <Skeleton className="h-1 w-full rounded-full" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    </div>
  );
}

export default function MockTestLibrary() {
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 200);
  const shouldReduceMotion = useReducedMotion();
  const { userProfile: user, isAdmin } = useAuth();
  const userId = user?.id;
  const isPaidUser = isAdmin || hasPaidAccess(user);

  const { data, loading } = useDataQuery(`mock-test-sets-${userId || 'anon'}`, () =>
    fetchMockSets(user)
  );

  const sets = useMemo(() => data?.sets || [], [data?.sets]);
  const sessions = useMemo(() => data?.sessions || {}, [data?.sessions]);
  const isInitialLoading = loading && !data;

  const summary = useMemo(
    () => computeLibrarySummary(sets, sessions, user, isAdmin),
    [sets, sessions, user, isAdmin]
  );

  const tabs = useMemo(() => {
    const list = [ALL_TAB];
    if (!isPaidUser && summary.counts.available < summary.counts.all) {
      list.push(AVAILABLE_TAB);
    }
    if (summary.counts['in-progress'] > 0) list.push(IN_PROGRESS_TAB);
    if (summary.counts.completed > 0) list.push(COMPLETED_TAB);
    return list;
  }, [isPaidUser, summary.counts]);

  const effectiveTab = tabs.some((t) => t.id === activeTab) ? activeTab : 'all';

  const filteredGroups = useMemo(
    () =>
      filterSets(sets, sessions, effectiveTab, debouncedSearch, user, isAdmin).map((set) => ({
        ...set,
        isLocked: !isAdmin && !hasContentAccess(user, set.tier),
      })),
    [sets, sessions, effectiveTab, debouncedSearch, user, isAdmin]
  );

  const hasActiveFilter = effectiveTab !== 'all' || searchQuery.trim().length > 0;
  const hasLockedSets = !isPaidUser && summary.counts.available < summary.counts.all;

  return (
    <>
      <DocumentHead
        title="IELTS Mock Test Library | IELTS Ai Pro"
        description="Take full four-skill IELTS mock test sets covering Reading, Listening, Writing and Speaking."
      />
      <main className="relative min-h-full overflow-hidden bg-[#f8f8fb] px-3 py-4 text-slate-950 dark:bg-[#08080a] dark:text-white sm:px-4 md:px-5 md:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(#5a63df_1.2px,transparent_1.2px)] bg-size-[20px_20px] opacity-[0.10] dark:opacity-[0.14]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 z-0 h-112 w-112 rounded-full bg-[radial-gradient(circle,rgba(210,204,255,0.55),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(90,99,223,0.16),transparent_70%)]"
        />

        <div className="relative z-10 mx-auto max-w-[1600px] space-y-4">
          <header className="mb-1 flex flex-col gap-3 border-b border-[#eeedf7] pb-3 sm:pb-4 dark:border-white/[0.07]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 max-w-2xl">
                <Pill tone="accent">
                  <Sparkles className="h-3 w-3" />
                  Exam simulation
                </Pill>
                <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:mt-2 sm:text-2xl md:text-3xl">
                  Mock Test Library
                </h1>
                <p className={cn('mt-1 text-xs font-medium sm:text-sm', MUTED)}>
                  {hasLockedSets ? (
                    <>
                      <span className={cn(NUM, 'font-bold text-slate-700 dark:text-slate-200')}>
                        {summary.counts.available}
                      </span>{' '}
                      of{' '}
                      <span className={cn(NUM, 'font-bold text-slate-700 dark:text-slate-200')}>
                        {summary.counts.all}
                      </span>{' '}
                      full mock sets included on your Free plan — upgrade to unlock all sets.
                    </>
                  ) : (
                    'Full IELTS-standard exam sets covering Reading, Listening, Writing and Speaking.'
                  )}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-2.5">
                  <Pill tone="sky">Original IELTS-standard mocks</Pill>
                  <Pill tone="emerald">Full 4-skill simulation</Pill>
                </div>
              </div>

              {summary.latestResume ? (
                <Link
                  to={summary.latestResume.href}
                  className="group inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-[#5a63df] px-3.5 text-xs font-bold text-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#4a52c9] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#08080a] sm:self-end"
                >
                  <span className="truncate">Resume {summary.latestResume.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              ) : null}
            </div>

            <MockLibraryControls
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              activeTab={effectiveTab}
              setActiveTab={setActiveTab}
              tabs={tabs}
              counts={summary.counts}
            />
          </header>

          {isInitialLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <MockCardSkeleton key={i} />
              ))}
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className={cn(PANEL, 'p-4 sm:p-6')}>
              <Empty icon={ClipboardCheck}>
                <span className={cn(TITLE, 'block text-sm')}>
                  {hasActiveFilter ? 'No matching mock sets' : 'No mock sets published yet'}
                </span>
                <span className="mt-1 block">
                  {hasActiveFilter
                    ? 'Try clearing your search or switching the filter.'
                    : 'New mock sets appear here as soon as they are published.'}
                </span>
                {hasActiveFilter ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('all');
                      setSearchQuery('');
                    }}
                    className="mt-3 inline-flex h-8 items-center rounded-lg border border-[#e4e2f0] bg-white px-3 text-xs font-bold text-slate-700 transition-[border-color,color,transform] duration-150 hover:border-[#5a63df]/40 hover:text-[#5a63df] active:scale-[0.97] dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:text-[#afb5ff]"
                  >
                    Reset filters
                  </button>
                ) : null}
              </Empty>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredGroups.map((set, index) => (
                <motion.div
                  key={set.key}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          delay: Math.min(index * 0.035, 0.21),
                          duration: 0.2,
                          ease: [0.23, 1, 0.32, 1],
                        }
                  }
                >
                  <MockTestCard set={set} sessions={sessions} isLocked={set.isLocked} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
