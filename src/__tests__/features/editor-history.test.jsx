import { act, fireEvent, render, renderHook, screen, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEditorHistory } from '@/hooks/admin/useEditorHistory';
import TestEditorHeader from '@/components/admin/tests/creation/TestEditorHeader';
import { useState } from 'react';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
// Separate edits by more than the typing group window.
const pause = () => act(() => vi.advanceTimersByTime(1000));
function useHarness(ready = true, limit = 60) {
  const [value, setValue] = useState({ title: 'Original', questions: [{ answer: 'rose' }] });
  const history = useEditorHistory(value, setValue, ready, limit);
  return { value, setValue, ...history };
}
describe('Complete editor Undo/Redo history', () => {
  it('restores content and metadata together, then redoes the change', () => {
    const { result } = renderHook(() => useHarness());
    expect(result.current.canUndo).toBe(false);
    pause();
    act(() => result.current.setValue({ title: 'Updated', questions: [{ answer: 'tree' }] }));
    pause();
    act(() => result.current.undo());
    expect(result.current.value).toEqual({ title: 'Original', questions: [{ answer: 'rose' }] });
    expect(result.current.canRedo).toBe(true);
    pause();
    act(() => result.current.redo());
    expect(result.current.value).toEqual({ title: 'Updated', questions: [{ answer: 'tree' }] });
  });
  it('discards redo after a new edit following undo', () => {
    const { result } = renderHook(() => useHarness());
    pause();
    act(() => result.current.setValue({ title: 'First' }));
    pause();
    act(() => result.current.setValue({ title: 'Second' }));
    pause();
    act(() => result.current.undo());
    pause();
    act(() => result.current.setValue({ title: 'New branch' }));
    expect(result.current.canRedo).toBe(false);
    pause();
    act(() => result.current.undo());
    expect(result.current.value.title).toBe('First');
  });
  it('starts at hydrated state and ignores unchanged snapshots', () => {
    const { result, rerender } = renderHook(({ ready }) => useHarness(ready), {
      initialProps: { ready: false },
    });
    pause();
    act(() => result.current.setValue({ title: 'Loaded from DB' }));
    rerender({ ready: true });
    expect(result.current.canUndo).toBe(false);
    pause();
    act(() => result.current.setValue({ title: 'Loaded from DB' }));
    expect(result.current.canUndo).toBe(false);
    pause();
    act(() => result.current.setValue({ title: 'Edited' }));
    pause();
    act(() => result.current.undo());
    expect(result.current.value.title).toBe('Loaded from DB');
  });
  it('bounds memory and safely stops at both ends', () => {
    const { result } = renderHook(() => useHarness(true, 3));
    for (let n = 1; n <= 5; n++) {
      pause();
      act(() => result.current.setValue({ title: String(n) }));
    }
    pause();
    for (let n = 0; n < 5; n++) act(() => result.current.undo());
    expect(result.current.value.title).toBe('3');
    expect(result.current.canUndo).toBe(false);
    pause();
    for (let n = 0; n < 5; n++) act(() => result.current.redo());
    expect(result.current.value.title).toBe('5');
    expect(result.current.canRedo).toBe(false);
  });
  it('exposes named buttons and keeps save clicks explicit', () => {
    const undo = vi.fn(),
      redo = vi.fn(),
      save = vi.fn();
    render(
      <TestEditorHeader
        title="Example"
        metadata={{}}
        onMetadataChange={vi.fn()}
        onTitleChange={vi.fn()}
        onSave={save}
        onCancel={vi.fn()}
        history={{ undo, redo, canUndo: true, canRedo: false }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(save).toHaveBeenCalledWith(false);
    expect(screen.getByRole('textbox', { name: 'Test title' })).toHaveValue('Example');
  });
  it('groups fast typing into one step and splits on a pause', () => {
    const { result } = renderHook(() => useHarness());
    pause();
    for (const title of ['O', 'Or', 'Ori']) {
      act(() => result.current.setValue({ title }));
      act(() => vi.advanceTimersByTime(100));
    }
    pause();
    act(() => result.current.setValue({ title: 'Ori!' }));
    pause();
    act(() => result.current.undo());
    expect(result.current.value.title).toBe('Ori');
    pause();
    act(() => result.current.undo());
    expect(result.current.value.title).toBe('Original');
    expect(result.current.canUndo).toBe(false);
  });
  it('starts a new step after a click even while typing fast', () => {
    const { result } = renderHook(() => useHarness());
    pause();
    act(() => result.current.setValue({ title: 'Typed' }));
    act(() => vi.advanceTimersByTime(100));
    fireEvent.pointerDown(document.body);
    act(() => result.current.setValue({ title: 'Typed', questions: [] }));
    pause();
    act(() => result.current.undo());
    expect(result.current.value).toEqual({ title: 'Typed' });
  });
  it('keeps redo when the editor normalises restored content', () => {
    const { result } = renderHook(() => useHarness());
    pause();
    act(() => result.current.setValue({ title: '<p>Edited</p>' }));
    pause();
    act(() => result.current.undo());
    // Rich-text fields rewrite the restored HTML right after the restore.
    act(() =>
      result.current.setValue({ title: 'Original', questions: [{ answer: 'rose' }], n: 1 })
    );
    expect(result.current.canRedo).toBe(true);
    pause();
    act(() => result.current.redo());
    expect(result.current.value.title).toBe('<p>Edited</p>');
  });
  it('runs undo and redo from the keyboard, but not inside dialogs', () => {
    const { result } = renderHook(() => useHarness());
    pause();
    act(() => result.current.setValue({ title: 'Edited' }));
    pause();
    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(result.current.value.title).toBe('Original');
    pause();
    fireEvent.keyDown(window, { key: 'z', metaKey: true, shiftKey: true });
    expect(result.current.value.title).toBe('Edited');
    pause();
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    pause();
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(result.current.value.title).toBe('Edited');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const field = document.createElement('textarea');
    dialog.appendChild(field);
    document.body.appendChild(dialog);
    pause();
    fireEvent.keyDown(field, { key: 'z', metaKey: true });
    expect(result.current.value.title).toBe('Edited');
    dialog.remove();
  });
});
