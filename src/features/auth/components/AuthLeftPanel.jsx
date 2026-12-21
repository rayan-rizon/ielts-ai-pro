import { memo, useEffect, useRef, useSyncExternalStore } from 'react';
import dayPoster from './study-day.webp';
import nightPoster from './study-night.webp';

const desktop = window.matchMedia('(min-width: 901px)');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

function subscribe(update) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  desktop.addEventListener('change', update);
  reduced.addEventListener('change', update);
  return () => {
    observer.disconnect();
    desktop.removeEventListener('change', update);
    reduced.removeEventListener('change', update);
  };
}

function preferences() {
  if (!desktop.matches) return 'hidden';
  const theme = document.documentElement.classList.contains('dark') ? 'night' : 'day';
  return theme + (reduced.matches ? '-still' : '');
}

function StudyFilm() {
  const mode = useSyncExternalStore(subscribe, preferences);
  const player = useRef(null);

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    const sync = () => {
      if (document.hidden) video.pause();
      else video.play().catch(() => {}); // The poster remains visible if autoplay is blocked.
    };
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [mode]);

  if (mode === 'hidden') return null;
  const poster = mode.startsWith('night') ? nightPoster : dayPoster;
  if (mode.endsWith('-still')) return <img className="auth-art" alt="" src={poster} />;

  return (
    <video
      key={mode}
      className="auth-art"
      aria-hidden="true"
      ref={player}
      poster={poster}
      src={`/videos/study-${mode}.mp4`}
      autoPlay
      muted
      loop
      playsInline
      disablePictureInPicture
    />
  );
}

export const AuthLeftPanel = memo(function AuthLeftPanel() {
  return (
    <aside className="auth-story">
      <StudyFilm />
      <h2>
        Small steps.
        <br />
        <em>Steady progress.</em>
      </h2>
      <p>Practise at your pace, review feedback and pick up where you left off.</p>
    </aside>
  );
});
