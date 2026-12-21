import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { ADMIN_TAB_SKELETONS } from '@/features/admin/adminTabs';
import { m, AnimatePresence } from 'framer-motion';
import { Input } from '@/components/ui/input';
import {
  Plus,
  Search,
  BookOpen,
  Headphones,
  PenTool,
  Mic,
  GraduationCap,
  ArrowDownCircle,
  Download,
  MoreVertical,
  Sparkles,
  LockKeyhole,
  UnlockKeyhole,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/cn';
import { useTestManagement } from '@/hooks/admin/useTestManagement';
import { useTestSaving } from '@/hooks/admin/useTestSaving';
import { useTimedUnlock } from '@/hooks/admin/useTimedUnlock';
import { useTestChangeActions } from './useTestChangeActions';
import TestCreator from './creation/TestCreator';
import TestTable from './list/TestTable';
import BulkActionBar from './list/BulkActionBar';
import DeleteTestModal from './list/DeleteTestModal';
import BulkDeleteModal from './list/BulkDeleteModal';
import TestUnlockModal from './list/TestUnlockModal';
const SavedTestPreview = lazy(() => import('./preview/SavedTestPreview'));
import PaginationControls from '../shared/PaginationControls';
import {
  MICRO,
  NUM,
  PANEL,
  Kpi,
  AdminButton,
  AdminPageHeader,
  STAGGER_CONTAINER,
  FADE_UP,
  AdminPageSkeleton,
} from '../ui/primitives';

import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

const AiReadingDraftModal = lazy(() => import('./ai/AiReadingDraftModal'));

const TEST_STRUCTURES = [
  { key: 'reading', name: 'Reading', icon: BookOpen, accent: 'text-sky-600 dark:text-sky-400' },
  {
    key: 'listening',
    name: 'Listening',
    icon: Headphones,
    accent: 'text-violet-600 dark:text-violet-400',
  },
  {
    key: 'writing',
    name: 'Writing',
    icon: PenTool,
    accent: 'text-amber-600 dark:text-amber-400',
  },
  { key: 'speaking', name: 'Speaking', icon: Mic, accent: 'text-rose-600 dark:text-rose-400' },
];

const FIELD_INPUT =
  'h-8 rounded-md border-stone-300 dark:border-white/15 bg-white dark:bg-[#131315] text-xs font-medium';

const STATUS_FILTERS = ['active', 'draft', 'archived'];
const STATUS_IS_ACTIVE = { active: true, draft: false };

const readStatusFilter = (searchParams) => {
  const status = searchParams.get('status');
  return STATUS_FILTERS.includes(status) ? status : 'all';
};

const withStatus = (params, status) => {
  const next = new URLSearchParams(params);
  if (status === 'all') next.delete('status');
  else next.set('status', status);
  return next;
};

const pageIdsKey = (enabled, rows) => (enabled ? rows.map((row) => row.id).join(',') : '');

// The full-page skeleton is for the first load only; a filter that matches
// nothing must keep the toolbar on screen.
const showsFirstLoad = (loading, rows, filtered) => loading && rows.length === 0 && !filtered;

const TestSearchInput = ({ testType, value, onChange }) => (
  <div className="relative flex-1 w-full">
    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
    <Input
      aria-label={`Search ${testType} tests`}
      placeholder={`Search ${testType} tests…`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(FIELD_INPUT, 'pl-8 w-full')}
    />
  </div>
);

// List rows leave out the passage body; editors and the preview get the whole
// test, read when it is opened. A failed read has already told the admin.
function fullTestOpeners({
  loadFullTest,
  whenUnlocked,
  editorSession,
  setEditingTest,
  setPreviewTest,
}) {
  const openFullTest = async (test, open) => {
    const fullTest = await loadFullTest(test);
    if (fullTest) open(fullTest);
  };
  return {
    openEditor: (test) =>
      whenUnlocked(() =>
        openFullTest(test, (fullTest) => {
          editorSession.current = true;
          setEditingTest(fullTest);
        })
      ),
    openPreview: (test) => openFullTest(test, setPreviewTest),
  };
}

const TestManagement = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedTestType, setSelectedTestType] = useState(
    searchParams.get('testType') || 'reading'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showAiCreator, setShowAiCreator] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [previewTest, setPreviewTest] = useState(null);
  const [archiveDetails, setArchiveDetails] = useState({});
  const changeLock = useTimedUnlock();
  // An editor opened while unlocked may always save, even if the 30-minute
  // window runs out mid-edit. Leaving the editor ends that permission.
  const editorSession = useRef(false);

  // Status lives in the URL so the Archived view can be linked and survives reloads.
  const statusFilter = readStatusFilter(searchParams);
  const setStatusFilter = (status) => setSearchParams((prev) => withStatus(prev, status));
  const [tierFilter, setTierFilter] = useState('all');
  const [cambridgeFilter, setCambridgeFilter] = useState('all');
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const isArchiveView = statusFilter === 'archived';

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    passages,
    questions,
    pagination,
    loading,
    counts,
    fetchAllData,
    loadFullTest,
    archiveTests,
    restoreTests,
    deleteArchivedTests,
    fetchArchiveDetails,
    duplicateTest,
    bulkUpdateStatus,
    exportTest,
    importTest,
    bulkExportTests,
    bulkImportTests,
  } = useTestManagement();

  const {
    whenUnlocked,
    testsToDelete,
    setTestsToDelete,
    handleArchive,
    handleRestore,
    requestPermanentDelete,
    confirmPermanentDelete,
    handleBulkStatus,
  } = useTestChangeActions({
    changeLock,
    onNeedUnlock: () => setShowUnlockModal(true),
    clearSelection: () => setSelectedIds([]),
    selectedIds,
    archiveTests,
    restoreTests,
    deleteArchivedTests,
    bulkUpdateStatus,
  });

  const closeEditor = () => {
    editorSession.current = false;
    setIsCreatingTest(false);
    setEditingTest(null);
  };

  const { saveTest } = useTestSaving(() => {
    closeEditor();
    changeLock.extend();
    fetchAllData(getApiFilters(), pagination.page, pagination.pageSize);
  });

  const getApiFilters = () => ({
    test_type: selectedTestType,
    view: isArchiveView ? 'archived' : 'library',
    searchQuery: debouncedSearch,
    is_active: STATUS_IS_ACTIVE[statusFilter],
    access_tier: tierFilter === 'all' ? undefined : tierFilter,
    is_official_cambridge:
      cambridgeFilter === 'all' ? undefined : cambridgeFilter === 'cambridge' ? true : false,
    sortKey: sortConfig.key,
    sortDirection: sortConfig.direction,
  });

  useEffect(() => {
    setSelectedIds([]);
    fetchAllData(getApiFilters(), 1, pagination.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedTestType,
    debouncedSearch,
    statusFilter,
    tierFilter,
    cambridgeFilter,
    sortConfig,
    fetchAllData,
  ]);

  // Which archived tests the purge will keep because learners have results.
  // Keyed on the visible ids so a re-render never refetches the same page.
  const archivePageIds = pageIdsKey(isArchiveView, passages);
  const loadArchiveDetails = useRef(fetchArchiveDetails);
  loadArchiveDetails.current = fetchArchiveDetails;
  useEffect(() => {
    if (!archivePageIds) {
      setArchiveDetails((prev) => (Object.keys(prev).length ? {} : prev));
      return undefined;
    }
    let live = true;
    loadArchiveDetails.current(archivePageIds.split(',')).then((details) => {
      if (live) setArchiveDetails(details);
    });
    return () => {
      live = false;
    };
  }, [archivePageIds]);

  const goToPage = (page, pageSize = pagination.pageSize) => {
    setSelectedIds([]);
    fetchAllData(getApiFilters(), page, pageSize);
  };

  const onSaveTest = async (testData, isDraft = false) => {
    const existingId = testData?.passage?.id || testData?.id;
    if (existingId && !editorSession.current) return null;
    return saveTest(testData, isDraft);
  };

  // Creating is never locked, and later autosaves of the new test must work.
  const openCreator = () => {
    editorSession.current = true;
    setIsCreatingTest(true);
  };

  const opener = { loadFullTest, whenUnlocked, editorSession, setEditingTest, setPreviewTest };
  const { openEditor, openPreview } = fullTestOpeners(opener);

  const handleTestTypeChange = (type) => {
    setSelectedIds([]);
    setSelectedTestType(type);
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev);
      newParams.set('testType', type);
      return newParams;
    });
  };

  const handleDuplicate = async (test) => duplicateTest(test.id, getApiFilters());

  const handleImportClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.multiple = true;
    input.onchange = async (e) => {
      const files = Array.from(e.target.files);
      if (files.length === 1) await importTest(files[0], getApiFilters());
      else if (files.length > 1) await bulkImportTests(files, getApiFilters());
    };
    input.click();
  };

  const handleBulkExport = async () => {
    if (selectedIds.length > 0) {
      await bulkExportTests(selectedIds);
      setSelectedIds([]);
    }
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const selectedTests = passages.filter((p) => selectedIds.includes(p.id));
  const hasActiveFilters =
    searchQuery || statusFilter !== 'all' || tierFilter !== 'all' || cambridgeFilter !== 'all';

  if (showsFirstLoad(loading, passages, hasActiveFilters)) {
    return <AdminPageSkeleton {...ADMIN_TAB_SKELETONS.tests} />;
  }

  return (
    <AnimatePresence mode="wait">
      {isCreatingTest || editingTest ? (
        <m.div
          key="test-creator"
          initial={{ opacity: 0, y: 12, filter: 'blur(2px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <TestCreator
            initialData={editingTest}
            onSave={onSaveTest}
            onCancel={() => {
              const wasCreating = isCreatingTest;
              closeEditor();
              fetchAllData(getApiFilters(), wasCreating ? 1 : pagination.page, pagination.pageSize);
            }}
            testType={editingTest ? editingTest.test_type : selectedTestType}
          />
        </m.div>
      ) : (
        <m.div
          key="test-list"
          variants={STAGGER_CONTAINER}
          initial="hidden"
          animate="visible"
          exit={{
            opacity: 0,
            y: -8,
            filter: 'blur(2px)',
            transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
          }}
          className="space-y-4 pb-6"
        >
          <TestUnlockModal
            isOpen={showUnlockModal}
            onClose={() => setShowUnlockModal(false)}
            onConfirm={() => {
              changeLock.unlock();
              setShowUnlockModal(false);
            }}
          />
          {previewTest && (
            <Suspense fallback={<p role="status">Loading full preview…</p>}>
              <SavedTestPreview
                test={previewTest}
                questions={questions.filter((q) => q.passage_id === previewTest.id)}
                onClose={() => setPreviewTest(null)}
              />
            </Suspense>
          )}
          <DeleteTestModal
            test={testsToDelete.length === 1 ? testsToDelete[0] : null}
            isOpen={testsToDelete.length === 1}
            onClose={() => setTestsToDelete([])}
            onConfirm={confirmPermanentDelete}
          />
          <BulkDeleteModal
            count={testsToDelete.length}
            isOpen={testsToDelete.length > 1}
            confirmationKey={testsToDelete
              .map((t) => t.id)
              .sort()
              .join(',')}
            onClose={() => setTestsToDelete([])}
            onConfirm={confirmPermanentDelete}
          />

          <m.div variants={FADE_UP}>
            <AdminPageHeader
              title="Test Management"
              tip="Archive hides a test from students. It is deleted after 30 days unless students have results for it."
            >
              <AdminButton
                variant="outline"
                aria-label={
                  changeLock.unlocked
                    ? `Lock changes, ${changeLock.minutesLeft} min left`
                    : 'Unlock changes'
                }
                title={changeLock.unlocked ? 'Lock now' : 'Unlock for 30 minutes'}
                onClick={() => (changeLock.unlocked ? changeLock.lock() : setShowUnlockModal(true))}
              >
                {changeLock.unlocked ? (
                  <UnlockKeyhole className="h-3.5 w-3.5" />
                ) : (
                  <LockKeyhole className="h-3.5 w-3.5" />
                )}
                {changeLock.unlocked ? (
                  <span className={NUM}>{changeLock.minutesLeft}m</span>
                ) : (
                  'Unlock'
                )}
              </AdminButton>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <AdminButton variant="outline">
                    <MoreVertical className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                    Actions
                  </AdminButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={handleImportClick}>
                    <ArrowDownCircle className="w-4 h-4 mr-2 text-stone-500" />
                    Import data
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleBulkExport} disabled={selectedIds.length === 0}>
                    <Download className="w-4 h-4 mr-2 text-stone-500" />
                    Export selected ({selectedIds.length})
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={openCreator}>
                    <Plus className="w-4 h-4 mr-2" />
                    New test
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {['reading', 'listening'].includes(selectedTestType) && (
                <AdminButton variant="outline" onClick={() => setShowAiCreator(true)}>
                  <Sparkles className="w-3.5 h-3.5" /> Create with AI
                </AdminButton>
              )}
              <AdminButton onClick={openCreator}>
                <Plus className="w-3.5 h-3.5" />
                Create test
              </AdminButton>
            </AdminPageHeader>
            {showAiCreator && (
              <Suspense
                fallback={
                  <p role="status" className="text-xs py-3">
                    Opening AI creator…
                  </p>
                }
              >
                <AiReadingDraftModal
                  testType={selectedTestType}
                  onClose={() => setShowAiCreator(false)}
                  onSaved={() => {
                    setShowAiCreator(false);
                    toast.success(
                      `${selectedTestType === 'listening' ? 'Listening' : 'Reading'} draft saved`,
                      {
                        description:
                          'It is inactive. Review it before publishing from Test Management.',
                      }
                    );
                    fetchAllData(getApiFilters(), pagination.page, pagination.pageSize);
                  }}
                />
              </Suspense>
            )}
          </m.div>

          <m.div variants={FADE_UP} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Active" value={counts.active.toLocaleString()} />
            <Kpi label="Drafts" value={counts.draft.toLocaleString()} />
            <Kpi label="Archived" value={counts.archived.toLocaleString()} />
            <Kpi label="Sessions" value={counts.sessions.toLocaleString()} />
          </m.div>

          {/* Module tabs */}
          <m.div
            variants={FADE_UP}
            className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-white/4 rounded-lg border border-stone-200/80 dark:border-white/[0.07] w-full sm:w-fit overflow-x-auto no-scrollbar"
          >
            {TEST_STRUCTURES.map((typeInfo) => {
              const isActive = selectedTestType === typeInfo.key;
              const Icon = typeInfo.icon;
              return (
                <button
                  key={typeInfo.key}
                  onClick={() => handleTestTypeChange(typeInfo.key)}
                  className={cn(
                    'relative h-8 px-3.5 rounded-md font-bold text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.96]',
                    isActive
                      ? 'text-stone-900 dark:text-stone-50'
                      : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                  )}
                >
                  {isActive && (
                    <m.span
                      layoutId="testTypeActivePill"
                      className="absolute inset-0 bg-white dark:bg-[#131315] rounded-md shadow-2xs"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <Icon
                    className={cn(
                      'relative z-10 w-3.5 h-3.5 transition-colors',
                      isActive && typeInfo.accent
                    )}
                  />
                  <span className="relative z-10">{typeInfo.name}</span>
                </button>
              );
            })}
          </m.div>

          <m.div variants={FADE_UP} className={cn(PANEL, 'overflow-hidden')}>
            {/* Toolbar */}
            <div className="flex flex-col xl:flex-row gap-2.5 items-center p-3 border-b border-stone-100 dark:border-white/6">
              <TestSearchInput
                testType={selectedTestType}
                value={searchQuery}
                onChange={setSearchQuery}
              />

              <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className={cn(FIELD_INPUT, 'shadow-none w-[110px]')}>
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent className="shadow-none rounded-lg border-[#e4e2f0] dark:border-white/10 bg-white dark:bg-[#19181f] max-h-64">
                    <SelectGroup>
                      <SelectItem value="all">All status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Select value={tierFilter} onValueChange={setTierFilter}>
                  <SelectTrigger className={cn(FIELD_INPUT, 'shadow-none w-[110px]')}>
                    <SelectValue placeholder="Tier" />
                  </SelectTrigger>
                  <SelectContent className="shadow-none rounded-lg border-[#e4e2f0] dark:border-white/10 bg-white dark:bg-[#19181f] max-h-64">
                    <SelectGroup>
                      <SelectItem value="all">All tiers</SelectItem>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                      <SelectItem value="premium">Premium</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                <Select value={cambridgeFilter} onValueChange={setCambridgeFilter}>
                  <SelectTrigger className={cn(FIELD_INPUT, 'shadow-none w-[130px]')}>
                    <GraduationCap className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400 mr-1" />
                    <SelectValue placeholder="Source" />
                  </SelectTrigger>
                  <SelectContent className="shadow-none rounded-lg border-[#e4e2f0] dark:border-white/10 bg-white dark:bg-[#19181f] max-h-64">
                    <SelectGroup>
                      <SelectItem value="all">All sources</SelectItem>
                      <SelectItem value="cambridge">Cambridge only</SelectItem>
                      <SelectItem value="standard">Standard tests</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>

                {hasActiveFilters && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setTierFilter('all');
                      setCambridgeFilter('all');
                    }}
                    className={cn(
                      MICRO,
                      'h-8 px-2.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                    )}
                  >
                    Reset
                  </button>
                )}
              </div>

              <BulkActionBar
                count={selectedIds.length}
                archiveView={isArchiveView}
                locked={!changeLock.unlocked}
                onExport={handleBulkExport}
                onRestore={() => handleRestore(selectedTests)}
                onDeleteForever={() => requestPermanentDelete(selectedTests)}
                onActivate={() => handleBulkStatus(true)}
                onDraft={() => handleBulkStatus(false)}
                onArchive={() => handleArchive(selectedTests)}
              />
            </div>

            <AnimatePresence mode="wait">
              <m.div
                key={selectedTestType}
                initial={{ opacity: 0, y: 6, filter: 'blur(2px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <TestTable
                  loading={loading}
                  tests={passages}
                  questions={questions}
                  changesLocked={!changeLock.unlocked}
                  archiveView={isArchiveView}
                  archiveDetails={archiveDetails}
                  onPreview={openPreview}
                  onEdit={openEditor}
                  onArchive={(test) => handleArchive([test])}
                  onRestore={(test) => handleRestore([test])}
                  onDeleteForever={(test) => requestPermanentDelete([test])}
                  onDuplicate={handleDuplicate}
                  selectedIds={selectedIds}
                  onSelectionChange={setSelectedIds}
                  onSort={handleSort}
                  sortConfig={sortConfig}
                  onExport={exportTest}
                />
              </m.div>
            </AnimatePresence>

            <div className="px-4 py-3 border-t border-stone-100 dark:border-white/6">
              <PaginationControls
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={(page) => goToPage(page)}
                pageSize={pagination.pageSize}
                onPageSizeChange={(size) => goToPage(1, size)}
                totalItems={pagination.totalItems}
                itemName="tests"
              />
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
};

export default TestManagement;
