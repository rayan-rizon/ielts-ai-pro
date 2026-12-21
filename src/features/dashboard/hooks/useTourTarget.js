import { useLayoutEffect, useState } from 'react';

const TRACK_MS = 120;

function readTargetRect(selector) {
  const rect = document.querySelector(selector)?.getBoundingClientRect();
  if (!rect) return null;
  const isDrawn = Math.min(rect.width, rect.height) >= 2;
  const isOnScreen = rect.bottom >= 0 && rect.top <= window.innerHeight;
  return isDrawn && isOnScreen ? rect : null;
}

const isSameRect = (a, b) =>
  a === b ||
  (Boolean(a && b) && ['left', 'top', 'width', 'height'].every((side) => a[side] === b[side]));

/**
 * Scrolls the element into view, then follows it for as long as the step is
 * open. Cards on the dashboard still move while their data arrives, so a
 * single measurement leaves the highlight in the wrong place.
 */
export default function useTourTarget(selector, { alignToTop, reduceMotion }) {
  const [rect, setRect] = useState(null);

  useLayoutEffect(() => {
    if (!selector) {
      setRect(null);
      return undefined;
    }
    let scrolled = false;
    const update = () => {
      const target = document.querySelector(selector);
      if (target && !scrolled) {
        scrolled = true;
        target.scrollIntoView?.({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: alignToTop ? 'start' : 'center',
        });
      }
      const next = readTargetRect(selector);
      setRect((current) => (isSameRect(current, next) ? current : next));
    };
    update();
    const timer = window.setInterval(update, TRACK_MS);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [alignToTop, reduceMotion, selector]);

  return rect;
}
