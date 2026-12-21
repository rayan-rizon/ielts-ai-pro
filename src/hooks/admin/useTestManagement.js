import { useState, useEffect, useCallback, useRef } from 'react';
import { Question, TestSession } from '@/entities';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

// Archive state is server-owned: never carry it into a copy or an import.
const ARCHIVE_FIELDS = ['archived_at', 'archived_by'];
const withoutArchiveFields = (row) => {
  const copy = { ...row };
  ARCHIVE_FIELDS.forEach((field) => delete copy[field]);
  return copy;
};

const SORTABLE_COLUMNS = new Set([
  'created_at',
  'title',
  'is_active',
  'access_tier',
  'archived_at',
]);

const optionalFilters = (filters, archived) => [
  ['test_type', filters.test_type],
  ['is_active', archived ? undefined : filters.is_active],
  ['access_tier', filters.access_tier],
  ['is_official_cambridge', filters.is_official_cambridge],
];

function resolveSortKey(filters, archived) {
  if (SORTABLE_COLUMNS.has(filters.sortKey)) return filters.sortKey;
  return archived ? 'archived_at' : 'created_at';
}

const hasValue = (value) => value !== undefined && value !== null && value !== '';

function applyListFilters(query, filters, archived) {
  let next = archived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  optionalFilters(filters, archived).forEach(([column, value]) => {
    if (hasValue(value)) next = next.eq(column, value);
  });
  if (filters.searchQuery) next = next.ilike('title', `%${filters.searchQuery}%`);
  return next;
}

function applyListSort(query, filters, archived) {
  const sortKey = resolveSortKey(filters, archived);
  const sorted = query.order(sortKey, { ascending: filters.sortDirection === 'asc' });
  return sortKey === 'created_at' ? sorted : sorted.order('created_at', { ascending: false });
}

// The table never shows the passage body or transcript, and those two columns
// are most of each row (a Reading passage averages ~57 kB). They load with the
// whole test when it is opened for editing or preview: see loadFullTest.
const LIST_COLUMNS = [
  'id',
  'title',
  'test_type',
  'test_format',
  'topic',
  'access_tier',
  'is_official_cambridge',
  'cambridge_title',
  'cambridge_year',
  'cambridge_test_number',
  'audio_url',
  'is_active',
  'created_at',
  'updated_at',
  'question_count',
  'task_type',
  'duration_minutes',
  'total_questions',
  'archived_at',
  'archived_by',
].join(',');

// Admins read the passages table directly; the library view does not carry
// archive state. filters.view is 'library' (default) or 'archived'.
async function listAdminPassages(filters, page, pageSize) {
  const archived = filters.view === 'archived';
  const base = supabase.from('passages').select(LIST_COLUMNS, { count: 'exact' });
  const query = applyListSort(applyListFilters(base, filters, archived), filters, archived);
  const from = (page - 1) * pageSize;
  const { data, error, count } = await query.range(from, from + pageSize - 1);
  if (error) throw error;
  return { data: data || [], count: count || 0 };
}

export const EMPTY_COUNTS = { active: 0, draft: 0, archived: 0, sessions: 0 };

// Module-wide figures for the KPI row, not just the visible page.
async function fetchTestCounts(testType) {
  const head = (build) =>
    build(
      supabase
        .from('passages')
        .select('id', { count: 'exact', head: true })
        .eq('test_type', testType)
    );
  const [active, draft, archived, sessions] = await Promise.all([
    head((q) => q.is('archived_at', null).eq('is_active', true)),
    head((q) => q.is('archived_at', null).eq('is_active', false)),
    head((q) => q.not('archived_at', 'is', null)),
    supabase
      .from('test_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('test_type', testType),
  ]);
  const failed = [active, draft, archived, sessions].find((r) => r.error);
  if (failed) throw failed.error;
  return {
    active: active.count || 0,
    draft: draft.count || 0,
    archived: archived.count || 0,
    sessions: sessions.count || 0,
  };
}

function importedTestTitle(title) {
  const baseTitle = String(title)
    .trimEnd()
    .replace(/(?:[ \t]+\(Imported\))+$/i, '');
  return `${baseTitle} (Imported)`;
}

const importSingleTest = async (data) => {
  try {
    const {
      id: _oldId,
      created_at: _created_at,
      question_count: _qc,
      ...passageData
    } = data.passage;
    const newPassageData = {
      ...withoutArchiveFields(passageData),
      title: importedTestTitle(passageData.title),
      is_active: false,
    };

    const { data: newPassage, error: pError } = await supabase
      .from('passages')
      .insert(newPassageData)
      .select()
      .single();

    if (pError) throw pError;

    if (data.questions && data.questions.length > 0) {
      const newQuestions = data.questions.map((q) => {
        const { id: _id, created_at: __created_at, passage_id: ___passage_id, ...qData } = q;
        return { ...qData, passage_id: newPassage.id };
      });

      const { error: qError } = await supabase.from('questions').insert(newQuestions);

      if (qError) throw qError;
    }

    return true;
  } catch (error) {
    console.error('Failed to import single test:', error);
    return false;
  }
};

export const useTestManagement = () => {
  const [passages, setPassages] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Pagination State
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
    totalItems: 0,
    totalPages: 1,
  });

  const [counts, setCounts] = useState(EMPTY_COUNTS);

  // Quick Archive then Undo starts overlapping reloads; only the newest may
  // write, or an older response would show stale numbers.
  const countsRequest = useRef(0);
  const listRequest = useRef(0);

  const fetchCounts = useCallback(async (testType) => {
    const request = ++countsRequest.current;
    try {
      const next = await fetchTestCounts(testType);
      if (request === countsRequest.current) setCounts(next);
    } catch (error) {
      console.error('Error fetching test counts:', error);
    }
  }, []);

  // Keep the last filters so mutations can refresh the same view.
  const lastQuery = useRef({ filters: {}, page: 1, pageSize: 10 });

  const fetchAllData = useCallback(
    async (filters = {}, page = 1, pageSize = 10) => {
      lastQuery.current = { filters, page, pageSize };
      const request = ++listRequest.current;
      const isLatest = () => request === listRequest.current;
      try {
        setLoading(true);

        const { data: passagesData, count } = await listAdminPassages(filters, page, pageSize);
        if (!isLatest()) return;

        // A mutation can empty the last page; step back instead of showing nothing.
        const lastPage = Math.max(1, Math.ceil((count || 0) / pageSize));
        if (page > lastPage && (count || 0) > 0) {
          return await fetchAllData(filters, lastPage, pageSize);
        }

        setPassages(passagesData);
        if (filters.test_type) fetchCounts(filters.test_type);
        setPagination((prev) => ({
          ...prev,
          page,
          pageSize,
          totalItems: count || 0,
          totalPages: Math.ceil((count || 0) / pageSize),
        }));

        // Fetch questions only for these passages to save bandwidth. Questions
        // and usage counts depend only on the page's ids, so fetch them together.
        if (passagesData.length > 0) {
          const passageIds = passagesData.map((p) => p.id);
          const [questionsData, sessionCounts] = await Promise.all([
            Question.listByPassageIds(passageIds),
            TestSession.getCountsByPassageIds(passageIds),
          ]);
          if (!isLatest()) return;
          setQuestions(questionsData);
          setPassages((prev) =>
            prev.map((p) => ({
              ...p,
              usage_count: sessionCounts[p.id] || 0,
            }))
          );
        } else {
          setQuestions([]);
        }
      } catch (error) {
        if (!isLatest()) return;
        console.error('Error fetching admin data:', error);
        toast.error('Failed to load data');
        setPassages([]);
        setQuestions([]);
      } finally {
        // An older request finishing must not end the newer one's loading state.
        if (isLatest()) setLoading(false);
      }
    },
    [fetchCounts]
  );

  // The list holds LIST_COLUMNS only; editors and the preview need the whole
  // row. Returns null (after a toast) when it cannot be read.
  const loadFullTest = async (test) => {
    const { data, error } = await supabase.from('passages').select('*').eq('id', test.id).single();
    if (error || !data) {
      console.error('Error loading test:', error);
      toast.error('Could not open this test. Please try again.');
      return null;
    }
    return { ...test, ...data };
  };

  const refresh = (filters) => {
    const last = lastQuery.current;
    return fetchAllData(filters || last.filters, last.page, last.pageSize);
  };

  // Initial load is not automatic - the component should call fetchAllData with filters
  // But we set loading to false after a brief delay if no fetch is triggered
  useEffect(() => {
    // If component doesn't trigger a fetch within 100ms, stop showing loading spinner
    const timeout = setTimeout(() => {
      if (loading && passages.length === 0) {
        setLoading(false);
      }
    }, 100);
    return () => clearTimeout(timeout);
  }, [loading, passages.length]);

  // Moved rows leave the current view at once, so the Undo toast shows
  // without waiting; the page and counts reload in the background.
  const settleView = (ids) => {
    setPassages((prev) => prev.filter((p) => !ids.includes(p.id)));
    refresh();
  };

  // "Delete" moves tests to the archive. Nothing is removed and learner
  // records stay. Returns the archived tests so the caller can offer Undo.
  const archiveTests = async (tests) => {
    const ids = tests.map((t) => t.id);
    if (ids.length === 0) return null;
    try {
      const { error } = await supabase.rpc('admin_archive_tests', { p_ids: ids });
      if (error) throw error;
      settleView(ids);
      return tests.map((t) => ({ id: t.id, wasActive: !!t.is_active }));
    } catch (error) {
      console.error('Archive failed:', error);
      toast.error('Archive failed. Nothing changed.');
      return null;
    }
  };

  // Restored tests come back as drafts. Undo passes the tests that were live
  // before archiving so they go straight back to Active.
  const restoreTests = async (ids, { reactivateIds = [] } = {}) => {
    if (ids.length === 0) return false;
    try {
      const { error } = await supabase.rpc('admin_restore_tests', { p_ids: ids });
      if (error) throw error;
      if (reactivateIds.length > 0) {
        const { error: activateError } = await supabase
          .from('passages')
          .update({ is_active: true })
          .in('id', reactivateIds);
        if (activateError) throw activateError;
      }
      settleView(ids);
      return true;
    } catch (error) {
      console.error('Restore failed:', error);
      toast.error('Restore failed. Nothing changed.');
      await refresh();
      return false;
    }
  };

  // Permanent delete from the archive. The server refuses tests that have
  // learner results and reports them as kept.
  const deleteArchivedTests = async (ids) => {
    if (ids.length === 0) return null;
    try {
      const { data, error } = await supabase.rpc('admin_delete_archived_tests', { p_ids: ids });
      if (error) throw error;
      settleView(ids);
      return { deleted: data?.deleted ?? 0, kept: data?.kept ?? [] };
    } catch (error) {
      console.error('Permanent delete failed:', error);
      toast.error('Delete failed. Nothing removed.');
      return null;
    }
  };

  const fetchArchiveDetails = useCallback(async (ids) => {
    if (!ids.length) return {};
    const { data, error } = await supabase.rpc('admin_archived_test_records', { p_ids: ids });
    if (error) {
      console.error('Archive details failed:', error);
      return {};
    }
    return Object.fromEntries((data || []).map((row) => [row.passage_id, row.has_student_records]));
  }, []);

  const duplicateTest = async (testId, currentFilters = {}) => {
    setLoading(true);
    try {
      console.log('[duplicateTest] Starting duplication for:', testId);

      // 1. Get original passage
      const { data: original, error: fetchError } = await supabase
        .from('passages')
        .select('*')
        .eq('id', testId)
        .single();

      if (fetchError) throw fetchError;

      // 2. Create new passage
      const { id: _, created_at: __, ...passageData } = original;
      const newPassageData = {
        ...withoutArchiveFields(passageData),
        title: `${original.title} (Copy)`,
        is_active: false, // Default to draft
      };

      const { data: newPassage, error: createError } = await supabase
        .from('passages')
        .insert(newPassageData)
        .select()
        .single();

      if (createError) throw createError;

      // 3. Duplicate questions
      const { data: questions, error: qError } = await supabase
        .from('questions')
        .select('*')
        .eq('passage_id', testId);

      if (qError) throw qError;

      if (questions && questions.length > 0) {
        const newQuestions = questions.map((q) => {
          const { id, created_at, passage_id, ...qData } = q;
          return { ...qData, passage_id: newPassage.id };
        });

        const { error: insertQError } = await supabase.from('questions').insert(newQuestions);

        if (insertQError) throw insertQError;
      }

      toast.success('Test duplicated successfully.');
      fetchAllData(currentFilters, pagination.page, pagination.pageSize);
    } catch (error) {
      console.error('Duplicate failed:', error);
      toast.error('Failed to duplicate test.');
    } finally {
      setLoading(false);
    }
  };

  const bulkUpdateStatus = async (testIds, isActive) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('passages')
        .update({ is_active: isActive })
        .in('id', testIds)
        .is('archived_at', null);
      if (error) throw error;
      toast.success(
        `${testIds.length} ${testIds.length === 1 ? 'test' : 'tests'} set to ${isActive ? 'Active' : 'Draft'}`
      );
      await refresh();
      return true;
    } catch (err) {
      console.error('Bulk update failed:', err);
      toast.error('Status change failed. Nothing changed.');
      await refresh();
      return false;
    } finally {
      setLoading(false);
    }
  };

  const exportTest = async (testId) => {
    try {
      const { data: passage, error: pError } = await supabase
        .from('passages')
        .select('*')
        .eq('id', testId)
        .single();

      if (pError) throw pError;

      const { data: questions, error: qError } = await supabase
        .from('questions')
        .select('*')
        .eq('passage_id', testId);

      if (qError) throw qError;

      const exportData = {
        version: 1,
        exported_at: new Date().toISOString(),
        passage,
        questions,
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ielts-test-${passage.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Test exported successfully');
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export test');
    }
  };

  const importTest = async (file, currentFilters = {}) => {
    setLoading(true);
    try {
      const text = await file.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('Invalid JSON file');
      }

      // Check if it's a bulk export file (multiple tests)
      if (data.tests && Array.isArray(data.tests)) {
        // Handle bulk export format - import all tests
        let successCount = 0;
        let failCount = 0;

        for (const testData of data.tests) {
          try {
            const result = await importSingleTest(testData);
            if (result) successCount++;
            else failCount++;
          } catch (e) {
            console.error('Error importing test from bulk file:', e);
            failCount++;
          }
        }

        if (successCount > 0) {
          toast.success(
            `Successfully imported ${successCount} test${successCount > 1 ? 's' : ''}${failCount > 0 ? `, ${failCount} failed` : ''}`
          );
        } else if (failCount > 0) {
          toast.error(`Failed to import ${failCount} test${failCount > 1 ? 's' : ''}`);
        }

        fetchAllData(currentFilters, pagination.page, pagination.pageSize);
        return successCount > 0;
      }

      // Single test format
      if (!data.passage || !Array.isArray(data.questions)) {
        throw new Error('Invalid test file format: missing passage or questions');
      }

      // 1. Create Passage
      const {
        id: _oldId,
        created_at: _created_at,
        question_count: _qc,
        ...passageData
      } = data.passage;
      const newPassageData = {
        ...withoutArchiveFields(passageData),
        title: importedTestTitle(passageData.title),
        is_active: false, // Import as draft by default
      };

      const { data: newPassage, error: pError } = await supabase
        .from('passages')
        .insert(newPassageData)
        .select()
        .single();

      if (pError) throw pError;

      // 2. Create Questions
      if (data.questions.length > 0) {
        const newQuestions = data.questions.map((q) => {
          const { id: _id, created_at: __created_at, passage_id: ___passage_id, ...qData } = q;
          return { ...qData, passage_id: newPassage.id };
        });

        const { error: qError } = await supabase.from('questions').insert(newQuestions);

        if (qError) throw qError;
      }

      toast.success('Test imported successfully');
      fetchAllData(currentFilters, pagination.page, pagination.pageSize);
      return true;
    } catch (error) {
      console.error('Import failed:', error);
      toast.error(error.message || 'Failed to import test');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const bulkExportTests = async (testIds) => {
    try {
      const exportData = {
        version: 1,
        exported_at: new Date().toISOString(),
        tests: [],
      };

      for (const testId of testIds) {
        const { data: passage, error: pError } = await supabase
          .from('passages')
          .select('*')
          .eq('id', testId)
          .single();

        if (pError) {
          console.warn(`Failed to fetch passage ${testId}:`, pError);
          continue;
        }

        const { data: questions, error: qError } = await supabase
          .from('questions')
          .select('*')
          .eq('passage_id', testId);

        if (qError) {
          console.warn(`Failed to fetch questions for ${testId}:`, qError);
          continue;
        }

        exportData.tests.push({ passage, questions: questions || [] });
      }

      if (exportData.tests.length === 0) {
        toast.error('No tests could be exported');
        return;
      }

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ielts-tests-bulk-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Successfully exported ${exportData.tests.length} tests`);
    } catch (error) {
      console.error('Bulk export failed:', error);
      toast.error('Failed to export tests');
    }
  };

  const bulkImportTests = async (files, currentFilters = {}) => {
    setLoading(true);
    let successCount = 0;
    let failCount = 0;

    try {
      for (const file of files) {
        try {
          const text = await file.text();
          let data;
          try {
            data = JSON.parse(text);
          } catch (_e) {
            console.warn(`Invalid JSON in file ${file.name}`);
            failCount++;
            continue;
          }

          // Check if it's a bulk export file (multiple tests)
          if (data.tests && Array.isArray(data.tests)) {
            for (const testData of data.tests) {
              const result = await importSingleTest(testData);
              if (result) successCount++;
              else failCount++;
            }
          } else if (data.passage && Array.isArray(data.questions)) {
            // Single test file
            const result = await importSingleTest(data);
            if (result) successCount++;
            else failCount++;
          } else {
            console.warn(`Invalid format in file ${file.name}`);
            failCount++;
          }
        } catch (_e) {
          console.error(`Error processing file ${file.name}:`, _e);
          failCount++;
        }
      }

      if (successCount > 0) {
        toast.success(
          `Successfully imported ${successCount} test${successCount > 1 ? 's' : ''}${failCount > 0 ? `, ${failCount} failed` : ''}`
        );
      } else if (failCount > 0) {
        toast.error(`Failed to import ${failCount} test${failCount > 1 ? 's' : ''}`);
      }

      fetchAllData(currentFilters, pagination.page, pagination.pageSize);
      return successCount > 0;
    } catch (error) {
      console.error('Bulk import failed:', error);
      toast.error(error.message || 'Failed to import tests');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    passages,
    questions,
    sessions,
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
  };
};
