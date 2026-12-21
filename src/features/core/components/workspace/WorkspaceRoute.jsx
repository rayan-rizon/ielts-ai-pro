import React from 'react';
import { useLocation } from 'react-router-dom';
import LandingPage from '../../pages/LandingPage';
import WorkspaceFilm from './WorkspaceFilm';
import WorkspacePreview from './WorkspacePreview';
import FooterV2 from './FooterV2';

// The homepage already has the landing styles. Bring in the rest
// for client-side navigation once the first frame has painted.
function loadAppStyles() {
  const sheet = document.querySelector('link[data-workspace-styles]');
  if (!sheet) return;
  const film = document.querySelector('[data-motion-entry="hero-visual"] video');
  if (!film || window.location.hash) {
    sheet.disabled = false;
    return;
  }

  // Give the first moving frame priority over the dashboard stylesheet.
  // Warm it immediately on interaction, or on a blocked autoplay attempt.
  const controller = new AbortController();
  const options = { once: true, signal: controller.signal };
  const fallback = window.setTimeout(enable, 2000);
  function enable() {
    window.clearTimeout(fallback);
    controller.abort();
    sheet.disabled = false;
  }
  film.addEventListener('playing', enable, options);
  film.addEventListener('error', enable, options);
  window.addEventListener('pointerdown', enable, options);
  window.addEventListener('keydown', enable, options);
  return enable;
}

// Load the workspace as one route before the maintenance gate reveals the page.
export function Component() {
  React.useEffect(loadAppStyles, []);
  const { pathname } = useLocation();
  return (
    <LandingPage
      noIndex={pathname !== '/'}
      heroFilm={<WorkspaceFilm />}
      workspace={<WorkspacePreview />}
      footer={<FooterV2 />}
    />
  );
}
