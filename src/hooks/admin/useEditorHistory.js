import { useEffect, useRef, useState } from 'react';

// Typing within this window joins one undo step instead of one per keystroke.
export const HISTORY_GROUP_MS = 800;
// Changes this soon after a restore or after hydration, with no user input in
// between, are the editor normalising content (Quill rewrites HTML,
// auto-titles recompute). They update the current step instead of creating a
// new one, so Redo survives and the loaded state stays the baseline.
export const HISTORY_SETTLE_MS = 250;

const isUndoKey = (event) =>
  (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'z';
const isRedoKey = (event) =>
  (isUndoKey(event) && event.shiftKey) ||
  (event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'y');

const isHistoryShortcut = (event) =>
  event.type === 'keydown' && (isUndoKey(event) || isRedoKey(event));

// Keep complete editor snapshots in memory, never in a learner session or DB.
// Redo is discarded when a new change follows Undo; hydration is the baseline.
// Cmd/Ctrl+Z and Cmd+Shift+Z / Ctrl+Y drive this history across the whole
// editor, rich-text fields included, except inside dialogs.
export function useEditorHistory(value, restore, ready = true, limit = 60, options = {}) {
  const { shortcuts = true } = options;
  const key = JSON.stringify(value);
  const timeline = useRef({
    entries: [],
    index: -1,
    lastEditAt: 0,
    grouping: false,
    breakGroup: false,
    settleUntil: 0,
    userActed: false,
  });
  const latest = useRef({ key, restore, ready });
  latest.current = { key, restore, ready };
  const [, refresh] = useState(0);

  useEffect(() => {
    if (!ready) return;
    const state = timeline.current;
    const now = Date.now();
    if (state.entries.length === 0) {
      state.entries = [key];
      state.index = 0;
      state.settleUntil = now + HISTORY_SETTLE_MS;
      state.userActed = false;
      refresh((n) => n + 1);
      return;
    }
    if (state.entries[state.index] === key) return;

    if (now < state.settleUntil && !state.userActed) {
      state.entries[state.index] = key;
      return;
    }

    const extendGroup =
      state.grouping &&
      !state.breakGroup &&
      state.index === state.entries.length - 1 &&
      now - state.lastEditAt < HISTORY_GROUP_MS;
    if (extendGroup) {
      state.entries[state.index] = key;
    } else {
      state.entries = state.entries.slice(0, state.index + 1);
      state.entries.push(key);
      if (state.entries.length > limit) state.entries.shift();
      state.index = state.entries.length - 1;
    }
    state.lastEditAt = now;
    state.grouping = true;
    state.breakGroup = false;
    refresh((n) => n + 1);
  }, [key, ready, limit]);

  const move = (direction) => {
    const state = timeline.current;
    const index = state.index + direction;
    const inRange = index >= 0 && index < state.entries.length;
    if (!latest.current.ready || !inRange) return;
    state.index = index;
    state.grouping = false;
    state.settleUntil = Date.now() + HISTORY_SETTLE_MS;
    state.userActed = false;
    latest.current.restore(JSON.parse(state.entries[index]));
    refresh((n) => n + 1);
  };
  const moveRef = useRef(move);
  moveRef.current = move;

  // A click or a move to another field starts a new undo step, so a button
  // press never merges with the typing just before it. Any input also marks
  // the next change as the user's own, never a normalisation.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const state = timeline.current;
    const breakGroup = () => {
      state.breakGroup = true;
    };
    const markUserInput = (event) => {
      if (isHistoryShortcut(event)) return;
      state.userActed = true;
    };
    const breakEvents = ['pointerdown', 'focusin'];
    const inputEvents = ['pointerdown', 'keydown', 'input', 'change', 'paste', 'drop'];
    breakEvents.forEach((type) => document.addEventListener(type, breakGroup, true));
    inputEvents.forEach((type) => document.addEventListener(type, markUserInput, true));
    return () => {
      breakEvents.forEach((type) => document.removeEventListener(type, breakGroup, true));
      inputEvents.forEach((type) => document.removeEventListener(type, markUserInput, true));
    };
  }, []);

  useEffect(() => {
    if (!shortcuts || typeof window === 'undefined') return undefined;
    const onKeyDown = (event) => {
      if (!isUndoKey(event) && !isRedoKey(event)) return;
      const target = event.target;
      if (target instanceof Element && target.closest('[role="dialog"], [data-native-undo]')) {
        return;
      }
      // Capture phase: runs before Quill's own history so both stay in step.
      event.preventDefault();
      event.stopPropagation();
      moveRef.current(isRedoKey(event) ? 1 : -1);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [shortcuts]);

  return {
    undo: () => move(-1),
    redo: () => move(1),
    canUndo: ready && timeline.current.index > 0,
    canRedo: ready && timeline.current.index < timeline.current.entries.length - 1,
  };
}
