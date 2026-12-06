/**
 * Shared look and motion for the "test with a friend" flow.
 * You are the brand accent; the partner is a warm orange so the two read apart
 * in every comparison without introducing a second cool hue.
 */
export const YOU = {
  fill: 'bg-[#5a63df] dark:bg-[#8f97ff]',
  text: 'text-[#5a63df] dark:text-[#afb5ff]',
  avatar: 'bg-[#5a63df] text-white',
};

export const PAL = {
  fill: 'bg-[#e0723f] dark:bg-[#f0956a]',
  text: 'text-[#b4532a] dark:text-[#f3a882]',
  avatar: 'bg-[#b4532a] text-white',
};

/** Strong ease-out for UI (matches --ease-sidebar in index.css). */
export const EASE_OUT = [0.23, 1, 0.32, 1];

/** Entrance for a block that appears with a stage: rise 8px and fade in. */
export function rise(index = 0) {
  return {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.26, ease: EASE_OUT, delay: index * 0.05 },
  };
}

/** Swap of a short label or icon (status pills, copy button). */
export const SWAP = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
  transition: { duration: 0.16, ease: EASE_OUT },
};

export function testLabel(type) {
  return type === 'listening' ? 'Listening' : 'Reading';
}

export function formatQuestionType(type) {
  const text = String(type || '').replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
