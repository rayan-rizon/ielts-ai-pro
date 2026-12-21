import { m } from 'framer-motion';
import { useState } from 'react';

/**
 * One view of a library (a tab or layout of cards). A switch replaces the old
 * view at once and fades the new one in briefly: there is no exit fade to wait
 * for, which used to hold every tab switch back by about 400 ms. The first
 * view appears without animation.
 */
export function LibraryViewFade({ viewKey, className, children }) {
  const [initialKey] = useState(viewKey);
  const [switched, setSwitched] = useState(false);
  if (!switched && viewKey !== initialKey) setSwitched(true);

  return (
    <m.div
      key={viewKey}
      initial={switched ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.12, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </m.div>
  );
}
