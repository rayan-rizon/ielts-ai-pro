import React, { useEffect, useRef, useState } from 'react';
import { animate, m, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { EASE_OUT, PILL_SPRING } from './motionTokens';

const canRoll = (from, to) => typeof from === 'number' && typeof to === 'number' && from !== to;

// Counts from the old number to the new one, so a price change reads as movement, not a swap.
// The first value and a value that replaces "no number" appear at once.
export function RollingNumber({ value, format, className }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const previous = useRef(value);

  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (reduced || !canRoll(from, value)) {
      setShown(value);
      return undefined;
    }
    const controls = animate(from, value, {
      duration: 0.5,
      ease: EASE_OUT,
      onUpdate: setShown,
    });
    return () => controls.stop();
  }, [value, reduced]);

  return <span className={className}>{typeof shown === 'number' ? format(shown) : shown}</span>;
}

// The selected-state background that slides between options sharing one `group`.
export function SlidingPill({ group, className, children }) {
  return (
    <m.span
      layoutId={group}
      aria-hidden="true"
      transition={PILL_SPRING}
      className={cn('absolute inset-0 -z-10', className)}
    >
      {children}
    </m.span>
  );
}

// Fades a section in when `swapKey` changes (tab switches). Mounts at once, so nothing waits.
export function FadeSwap({ swapKey, className, children }) {
  return (
    <m.div
      key={swapKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </m.div>
  );
}
