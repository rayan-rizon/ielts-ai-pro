import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/cn';

const EASE_SMOOTH_OUT = [0.22, 1, 0.36, 1];

/**
 * Tweens container height when form modes switch (e.g. sign in ↔ email link ↔ forgot password).
 * Negative margin + padding preserves input focus rings inside overflow-hidden.
 */
const canMeasure = (reduced, el) =>
  !reduced && Boolean(el) && typeof ResizeObserver !== 'undefined';

export function SmoothHeight({ className, children }) {
  const reduced = useReducedMotion();
  const innerRef = useRef(null);
  const [height, setHeight] = useState(null);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!canMeasure(reduced, el)) return undefined;

    const measure = () => {
      const next = el.offsetHeight;
      if (next > 0) setHeight(next);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [reduced]);

  const active = !reduced && height !== null;

  return (
    <div
      className={cn('-mx-1.5 -my-1 px-1.5 py-1', active && 't-resize overflow-hidden', className)}
      style={active ? { height: height + 8 } : undefined}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

/**
 * Directional slide + subtle cross-blur when stepping between sign-in, email-link, and reset views.
 * Mounts synchronously so form controls and test queries remain immediately available.
 */
export function StepTransition({ stepKey, direction = 1, className, children }) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      key={stepKey}
      initial={{ opacity: 0, x: direction * 10, filter: 'blur(2px)' }}
      animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.25, ease: EASE_SMOOTH_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
