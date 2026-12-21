import { useEffect, useRef } from 'react';

/** Wraps Tab at both ends of the dialog, and brings focus back in if it got out. */
function keepFocusInside(event, dialog) {
  const focusable = [...(dialog?.querySelectorAll('button:not([disabled]), a[href]') ?? [])];
  if (focusable.length === 0) return;
  const step = event.shiftKey ? -1 : 1;
  const current = focusable.indexOf(document.activeElement);
  const start = current === -1 && event.shiftKey ? 0 : current;
  event.preventDefault();
  focusable.at((start + step) % focusable.length).focus();
}

/**
 * Modal behaviour for the tour: the page behind cannot be clicked, scrolled or
 * tabbed to, and focus goes back where it was afterwards. The tour is portaled
 * to `body`, so making the app root inert does not touch it.
 */
export default function useTourDialog({ open, onClose, onBack, onNext }) {
  const containerRef = useRef(null);
  const handlers = useRef({});
  useEffect(() => {
    handlers.current = { Escape: onClose, ArrowLeft: onBack, ArrowRight: onNext };
  });

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const appRoot = document.getElementById('root');
    appRoot?.setAttribute('inert', '');

    const onKeyDown = (event) => {
      if (event.key === 'Tab') {
        keepFocusInside(event, containerRef.current);
        return;
      }
      const handler = handlers.current[event.key];
      if (!handler) return;
      event.preventDefault();
      handler();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      appRoot?.removeAttribute('inert');
      previousFocus?.focus?.();
    };
  }, [open]);

  return containerRef;
}
