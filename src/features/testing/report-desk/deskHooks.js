import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const WELL_IN_VIEW = '0px 0px -12% 0px';

/**
 * Adds `rd-seen` once a chart is on screen, so it draws when it can be watched.
 * `early` starts at the first visible pixel, for parts whose figures wait for it.
 */
export function useSeen(early = false) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const node = ref.current;
    if (seen || !node) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setSeen(true);
      },
      { rootMargin: early ? '0px' : WELL_IN_VIEW }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen, early]);
  return [ref, seen ? 'rd-seen' : ''];
}

/** Whether the report itself is at most `widest` pixels wide, whatever the screen is. */
export function useNarrow(ref, widest) {
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const { width } = node.getBoundingClientRect();
      if (width > 0) setNarrow(width <= widest);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, widest]);
  return narrow;
}

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function scrollToNode(node, block = 'start') {
  node?.scrollIntoView?.({ behavior: calm() ? 'auto' : 'smooth', block });
}

/**
 * On narrow screens a detail sits under the list it belongs to, often out of sight.
 * Scrolls to it there, and does nothing while the two are side by side.
 */
export function revealIfStacked(detail) {
  const list = detail?.previousElementSibling;
  if (!list) return;
  const stacked = detail.getBoundingClientRect().top >= list.getBoundingClientRect().bottom;
  if (stacked) scrollToNode(detail);
}

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Reads English out loud with the browser's own voice; a second tap stops it. */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(null);
  const stop = useCallback(() => {
    if (canSpeak()) window.speechSynthesis.cancel();
    setSpeaking(null);
  }, []);
  useEffect(() => () => canSpeak() && window.speechSynthesis.cancel(), []);
  const say = useCallback(
    (text) => {
      if (!canSpeak()) return;
      if (speaking === text) {
        stop();
        return;
      }
      window.speechSynthesis.cancel();
      const line = new SpeechSynthesisUtterance(text);
      line.lang = 'en-GB';
      line.rate = 0.92;
      const finish = () => setSpeaking((current) => (current === text ? null : current));
      line.onend = finish;
      line.onerror = finish;
      setSpeaking(text);
      window.speechSynthesis.speak(line);
    },
    [speaking, stop]
  );
  return { say, stop, speaking, available: canSpeak() };
}
