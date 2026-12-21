import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import TestManagement from '@/components/admin/tests';
const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  archive: vi.fn(),
  restore: vi.fn(),
  removeForever: vi.fn(),
  status: vi.fn(),
  fetch: vi.fn(),
  preview: vi.fn(),
  editor: vi.fn(),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), custom: vi.fn(), dismiss: vi.fn() },
  rows: null,
}));
const passage = { id: 'existing', title: 'Protected test', test_type: 'reading', is_active: true };
vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/hooks/admin/useTestManagement', () => ({
  useTestManagement: () => ({
    passages: mocks.rows || [passage],
    questions: [],
    pagination: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 },
    loading: false,
    counts: { active: 1, draft: 0, archived: 0, sessions: 0 },
    fetchAllData: mocks.fetch,
    // List rows leave out the passage body; opening reads the whole test.
    loadFullTest: async (test) => ({ ...test, content: 'Full passage' }),
    archiveTests: mocks.archive,
    restoreTests: mocks.restore,
    deleteArchivedTests: mocks.removeForever,
    fetchArchiveDetails: async () => ({}),
    bulkUpdateStatus: mocks.status,
  }),
}));
vi.mock('@/hooks/admin/useTestSaving', () => ({
  useTestSaving: (onSuccess) => ({
    saveTest: async (...args) => {
      mocks.save(...args);
      onSuccess();
      return { id: 'existing' };
    },
  }),
}));
vi.mock('@/components/admin/tests/creation/TestCreator', () => ({
  default: (props) => {
    mocks.editor(props);
    return (
      <div>
        <button onClick={props.onCancel}>Leave editor</button>
        <button onClick={() => props.onSave({ passage })}>Save edited test</button>
      </div>
    );
  },
}));
vi.mock('@/components/admin/tests/preview/SavedTestPreview', () => ({
  default: (props) => {
    mocks.preview(props);
    return (
      <div>
        Isolated preview<button onClick={props.onClose}>Close safe preview</button>
      </div>
    );
  },
}));
// The motion boundary is irrelevant to mutation authorization and otherwise
// delays mounting the list while the test is checking immediate re-locking.
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const Div = ({
    children,
    variants: _v,
    initial: _i,
    animate: _a,
    exit: _e,
    transition: _t,
    ...props
  }) => React.createElement('div', props, children);
  return { m: { div: Div, button: Div, span: Div }, AnimatePresence: ({ children }) => children };
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = null;
  window.sessionStorage.clear();
});
afterEach(cleanup);
const open = (url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <TooltipProvider>
        <TestManagement />
      </TooltipProvider>
    </MemoryRouter>
  );
async function unlock() {
  fireEvent.click(screen.getByRole('button', { name: 'Unlock changes' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Confirmation text' }), {
    target: { value: 'UNLOCK' },
  });
  fireEvent.click(screen.getAllByRole('button', { name: 'Unlock changes' }).at(-1));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /^Lock changes/ })).toBeInTheDocument()
  );
}
describe('Lock authorization across management flow', () => {
  it('opens previews without mounting an editor or writing data', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Protected test' }));
    await screen.findByText('Isolated preview');
    expect(mocks.editor).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.archive).not.toHaveBeenCalled();
  });
  it('stays unlocked after saving and leaving, but rejects a closed editor save', async () => {
    open();
    await unlock();
    fireEvent.click(screen.getByRole('button', { name: 'Edit', exact: true }));
    // The editor opens once the whole test has been read.
    fireEvent.click(await screen.findByRole('button', { name: 'Save edited test' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Edit', exact: true })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit', exact: true }));
    const leave = await screen.findByRole('button', { name: 'Leave editor' });
    const editorProps = mocks.editor.mock.calls.at(-1)[0];
    fireEvent.click(leave);
    expect(screen.getByRole('button', { name: 'Edit', exact: true })).toBeEnabled();
    await act(async () => {
      await editorProps.onSave({ passage });
    });
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });
  it('keeps the unlock across a reload and locks after 30 minutes', async () => {
    open();
    await unlock();
    cleanup();
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'],
    });
    try {
      open();
      expect(screen.getByRole('button', { name: 'Edit', exact: true })).toBeEnabled();
      act(() => vi.advanceTimersByTime(29 * 60 * 1000));
      expect(screen.getByRole('button', { name: 'Edit', exact: true })).toBeEnabled();
      act(() => vi.advanceTimersByTime(2 * 60 * 1000));
      expect(screen.getByRole('button', { name: /Edit locked/ })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Unlock changes' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
  it('lets an open editor save after the window runs out', async () => {
    open();
    await unlock();
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'],
    });
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Edit', exact: true }));
      // The editor opens once the whole test has been read.
      await act(async () => {});
      act(() => vi.advanceTimersByTime(31 * 60 * 1000));
      fireEvent.click(screen.getByRole('button', { name: 'Save edited test' }));
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
  });
  it('lets a new test keep autosaving after its first save', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Create test' }));
    const editorProps = mocks.editor.mock.calls.at(-1)[0];
    await act(async () => {
      await editorProps.onSave({ passage: { ...passage, id: 'new-id' } }, { silent: true });
    });
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });
  it('blocks bulk mutations while locked and keeps the unlock on module change', async () => {
    open();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Protected test' }));
    for (const name of ['Activate', 'Draft', 'Archive'])
      expect(screen.getByRole('button', { name, exact: true })).toBeDisabled();
    await unlock();
    fireEvent.click(screen.getByRole('button', { name: 'Listening', exact: true }));
    expect(screen.getByRole('button', { name: 'Edit', exact: true })).toBeEnabled();
    expect(mocks.status).not.toHaveBeenCalled();
    expect(mocks.archive).not.toHaveBeenCalled();
  });
  it('archives in one click and offers Undo that restores the live status', async () => {
    mocks.archive.mockResolvedValue([{ id: 'existing', wasActive: true }]);
    mocks.restore.mockResolvedValue(true);
    open();
    await unlock();
    fireEvent.click(screen.getByRole('button', { name: 'Archive', exact: true }));
    await waitFor(() => expect(mocks.archive).toHaveBeenCalledWith([passage]));
    const [message, options] = mocks.toast.success.mock.calls.at(-1);
    expect(message).toBe('Moved to archive');
    expect(options.description).toMatch(/Protected test/);
    await act(async () => {
      await options.action.onClick();
    });
    expect(mocks.restore).toHaveBeenCalledWith(['existing'], { reactivateIds: ['existing'] });
  });
  it('restores and permanently deletes only from the archive view', async () => {
    mocks.rows = [{ ...passage, is_active: false, archived_at: new Date().toISOString() }];
    mocks.restore.mockResolvedValue(true);
    mocks.removeForever.mockResolvedValue({ deleted: 0, kept: ['existing'] });
    open('/?status=archived');
    await unlock();
    fireEvent.click(screen.getByRole('button', { name: 'Restore as draft' }));
    await waitFor(() => expect(mocks.restore).toHaveBeenCalledWith(['existing']));
    fireEvent.click(screen.getByRole('button', { name: 'Delete forever' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Confirmation text' }), {
      target: { value: 'Protected test' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Delete/ }).at(-1));
    await waitFor(() => expect(mocks.removeForever).toHaveBeenCalledWith(['existing']));
    expect(mocks.toast.warning).toHaveBeenCalled();
  });
});
