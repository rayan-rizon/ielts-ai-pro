import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { preload } from 'react-dom';
import lightFilm from './media/tour-light.mp4';
import darkFilm from './media/tour-dark.mp4';
import lightPoster from './media/tour-light.webp';
import darkPoster from './media/tour-dark.webp';

import mobileLightFilm from './media/tour-light-small.mp4';
import mobileDarkFilm from './media/tour-dark-small.mp4';
import mobileLightPoster from './media/tour-light-small.webp';
import mobileDarkPoster from './media/tour-dark-small.webp';

// Pick a rendition once per page visit. Rotating a phone must not restart the download.
const compact = window.matchMedia('(max-width: 600px)').matches;
const renditions = compact
  ? { light: [mobileLightFilm, mobileLightPoster], dark: [mobileDarkFilm, mobileDarkPoster] }
  : { light: [lightFilm, lightPoster], dark: [darkFilm, darkPoster] };
function theme() {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}
// Start the first frame in parallel with the site availability check.
preload(renditions[theme()][1], { as: 'image', fetchPriority: 'high' });

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const label =
  'Sample IELTS practice with vocabulary, listening review, writing feedback and a speaking study plan';

function subscribe(update) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener('change', update);
  return () => {
    observer.disconnect();
    reduced.removeEventListener('change', update);
  };
}

function preferences() {
  return theme() + (reduced.matches ? '-still' : '');
}

function watchPlayback(video, position) {
  let visible = false;
  const sync = () => {
    if (visible && !document.hidden) video.play().catch(() => {});
    else video.pause();
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  // Let the hero finish entering before decoding the first moving frames.
  const entrance = video.closest('[data-motion-entry="hero-visual"]')?.getAnimations?.() ?? [];
  let disposed = false;
  Promise.allSettled(entrance.map((animation) => animation.finished)).then(() => {
    if (!disposed) observer.observe(video);
  });
  document.addEventListener('visibilitychange', sync);
  return () => {
    disposed = true;
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
    video.pause();
    if (video.readyState) position.current = video.currentTime;
  };
}

export default function WorkspaceFilm() {
  const mode = useSyncExternalStore(subscribe, preferences);
  const video = useRef(null);
  const position = useRef(0);
  const [film, poster] = renditions[mode.split('-')[0]];
  const size = 'block h-full w-full object-contain';

  useEffect(() => {
    if (video.current) return watchPlayback(video.current, position);
  }, [mode]);

  if (mode.endsWith('-still')) {
    return (
      <img
        className={size}
        src={poster}
        alt="Reading practice with a saved word and an explanation from the AI Reading Assistant"
      />
    );
  }
  return (
    <video
      key={mode}
      ref={video}
      className={size}
      width="1280"
      height="720"
      src={film}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      onLoadedMetadata={({ currentTarget }) => {
        if (position.current) currentTarget.currentTime = position.current;
      }}
      aria-label={label}
      data-oid="hero-video"
    />
  );
}
