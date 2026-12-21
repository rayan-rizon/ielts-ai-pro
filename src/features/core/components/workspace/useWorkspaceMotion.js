import { useEffect } from 'react';

function trackScroll(root, bar) {
  const content = root.closest('#v2-smooth-content');
  const hero = content.querySelector('[data-hero-root]');
  const film = hero.querySelector("[data-motion-entry='hero-visual'] > div");
  const copy = hero.querySelector('.relative.z-10.min-w-0.flex');
  let distance, heroHeight, frame;
  let lastProgress = -1;

  function draw() {
    frame = 0;
    const y = Math.max(0, window.scrollY);
    bar.style.transform = 'scaleX(' + Math.min(y / distance, 1) + ')';
    const progress = Math.min(y / heroHeight, 1);
    if (progress === lastProgress) return;
    lastProgress = progress;
    film.style.translate = '0 ' + 44 * progress + 'px';
    film.style.scale = 1 - 0.025 * progress;
    if (copy) {
      copy.style.translate = '0 ' + -24 * progress + 'px';
      copy.style.opacity = 1 - 0.12 * progress;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function measure() {
    distance = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    heroHeight = Math.max(1, hero.offsetHeight);
    schedule();
  }
  const observer = new ResizeObserver(measure);
  observer.observe(content);
  observer.observe(hero);
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', schedule, { passive: true });
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', measure);
    window.removeEventListener('scroll', schedule);
    cancelAnimationFrame(frame);
    bar.style.removeProperty('transform');
    film.style.removeProperty('translate');
    film.style.removeProperty('scale');
    copy?.style.removeProperty('translate');
    copy?.style.removeProperty('opacity');
  };
}

function trackPointer(root) {
  const film = root.closest('main').querySelector("[data-motion-entry='hero-visual'] > div");
  const frame = film.parentElement;
  function tilt(event) {
    if (event.pointerType !== 'mouse') return;
    const rect = frame.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    film.style.transform = `perspective(1100px) translateX(${x * 10}px) rotateY(${x * 2.2}deg) rotateX(${y * -1.6}deg)`;
  }
  function reset() {
    film.style.removeProperty('transform');
  }
  frame.addEventListener('pointermove', tilt);
  frame.addEventListener('pointerleave', reset);
  return () => {
    frame.removeEventListener('pointermove', tilt);
    frame.removeEventListener('pointerleave', reset);
    reset();
  };
}

function setupShowcases(root) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        entry.target.toggleAttribute(
          'data-visible',
          entry.isIntersecting && entry.intersectionRatio >= 0.45
        );
      }
    },
    { threshold: 0.45, rootMargin: '0px 0px -48px' }
  );
  root.querySelectorAll('.ws-art, .ws-report').forEach((art) => observer.observe(art));
  return () => {
    observer.disconnect();
    root.querySelectorAll('[data-visible]').forEach((el) => el.removeAttribute('data-visible'));
  };
}

export function useWorkspaceMotion({ rootRef, progressBarRef }) {
  useEffect(() => {
    const root = rootRef.current;
    const bar = progressBarRef.current;
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let cleanups = [];
    function stop() {
      cleanups.forEach((dispose) => dispose());
      cleanups = [];
    }
    function sync() {
      stop();
      if (!motion.matches) return;
      cleanups = [setupShowcases(root), trackScroll(root, bar), trackPointer(root)];
    }
    sync();
    motion.addEventListener('change', sync);
    return () => {
      motion.removeEventListener('change', sync);
      stop();
    };
  }, [rootRef, progressBarRef]);
}
