import { useState } from 'react';
import { toast } from 'sonner';
import { formatTestTitle } from '@/lib/utils';
const ARCHIVE_UNDO_MS = 10000;

// "Archived" for one test, "3 archived" for several. Toasts reuse the
// button's verb so each action reads the same from click to confirmation.
const countLabel = (count, verb) => (count === 1 ? verb : `${count} ${verb.toLowerCase()}`);

// Protected test changes: archive (with Undo), restore, permanent delete and
// bulk status. Each runs only while changes are unlocked, otherwise it opens
// the unlock dialog, and each success restarts the 30-minute window.
export function useTestChangeActions({
  changeLock,
  onNeedUnlock,
  clearSelection,
  selectedIds,
  archiveTests,
  restoreTests,
  deleteArchivedTests,
  bulkUpdateStatus,
}) {
  const [testsToDelete, setTestsToDelete] = useState([]);
  // Run a protected action now, or ask to unlock first.
  const whenUnlocked = (action) => {
    if (changeLock.isUnlocked()) return action();
    onNeedUnlock();
    return undefined;
  };

  const handleArchive = (tests) =>
    whenUnlocked(async () => {
      const archived = await archiveTests(tests);
      if (!archived) return;
      changeLock.extend();
      clearSelection();
      const ids = archived.map((t) => t.id);
      const reactivateIds = archived.filter((t) => t.wasActive).map((t) => t.id);
      const single = tests.length === 1;
      toast.success(single ? 'Moved to archive' : `${tests.length} tests moved to archive`, {
        description: single
          ? `${formatTestTitle(tests[0])} is hidden from students.`
          : 'Hidden from students. Restore them within 30 days.',
        duration: ARCHIVE_UNDO_MS,
        action: {
          label: 'Undo',
          onClick: async () => {
            if (await restoreTests(ids, { reactivateIds })) {
              toast.success(single ? 'Restored' : `${ids.length} tests restored`);
            }
          },
        },
      });
    });

  const handleRestore = (tests) =>
    whenUnlocked(async () => {
      const ok = await restoreTests(tests.map((t) => t.id));
      if (!ok) return;
      changeLock.extend();
      clearSelection();
      toast.success(countLabel(tests.length, 'Restored as draft'));
    });

  const requestPermanentDelete = (tests) => whenUnlocked(() => setTestsToDelete(tests));

  const confirmPermanentDelete = async () => {
    if (!changeLock.isUnlocked() || testsToDelete.length === 0) return false;
    const result = await deleteArchivedTests(testsToDelete.map((t) => t.id));
    if (!result) return false;
    changeLock.extend();
    setTestsToDelete([]);
    clearSelection();
    if (result.deleted > 0) {
      toast.success(countLabel(result.deleted, 'Deleted forever'));
    }
    if (result.kept.length > 0) {
      toast.warning(`Kept ${result.kept.length} with student results`);
    }
    return true;
  };

  const handleBulkStatus = (isActive) =>
    whenUnlocked(async () => {
      if (await bulkUpdateStatus(selectedIds, isActive)) {
        changeLock.extend();
        clearSelection();
      }
    });

  return {
    whenUnlocked,
    testsToDelete,
    setTestsToDelete,
    handleArchive,
    handleRestore,
    requestPermanentDelete,
    confirmPermanentDelete,
    handleBulkStatus,
  };
}
