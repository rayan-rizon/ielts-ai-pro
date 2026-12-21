import { useState, useEffect } from 'react';

/**
 * Tracks whether the page has scrolled past a threshold
 * and optionally computes scroll progress as a percentage (0–100).
 * Passing trackProgress = false avoids re-rendering on every scroll frame
 * when an external GSAP ScrollTrigger drives the progress bar.
 */
export function useScrollProgress(threshold = 20, { trackProgress = true } = {}) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;

      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const nextScrolled = y > threshold;
        setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

        if (trackProgress) {
          const height =
            document.documentElement.scrollHeight - document.documentElement.clientHeight;
          if (height > 0) {
            setScrollProgress((y / height) * 100);
          }
        }
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [threshold, trackProgress]);

  return { isScrolled, scrollProgress };
}
