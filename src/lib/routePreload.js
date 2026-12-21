import { createElement, lazy, useState } from 'react';
import { matchRoutes } from 'react-router-dom';

/**
 * `React.lazy` with a head start.
 *
 * A lazy component suspends once even when its code is already downloaded, and
 * React then keeps that placeholder up for about 300ms. Once the code is here,
 * this renders the component directly, so no placeholder appears at all.
 *
 * `onError` may return a replacement module (used after a deploy, when the old
 * chunk is gone); otherwise the error reaches the route's error page.
 */
export function preloadableLazy(load, onError) {
  let Loaded = null;
  const remember = (module) => {
    Loaded = module.default;
    return module;
  };

  const Lazy = lazy(() =>
    load().then(remember, (error) => {
      const replacement = onError?.(error);
      if (replacement) return replacement;
      throw error;
    })
  );

  function PreloadableComponent(props) {
    // Fixed for the life of the instance: changing type would remount the page.
    const [Component] = useState(() => Loaded ?? Lazy);
    return createElement(Component, props);
  }

  // A head start only: rendering the component repeats a failed import and
  // reports it there.
  PreloadableComponent.preload = () =>
    load().then(
      (module) => void remember(module),
      () => {}
    );
  PreloadableComponent.isLoaded = () => Loaded !== null;
  return PreloadableComponent;
}

/**
 * Fetches a route's shell and page together. Requested one after another, each
 * piece of code put up its own loading screen.
 *
 * `shellReady` tells ProtectedRoute whether it can open the route straight
 * away: with the shell in place, only the page area still needs a placeholder.
 */
export function createRoutePreload(shell, page, extra) {
  const preload = () =>
    Promise.all([...shell.map((part) => part.preload()), page.preload(), extra?.()]);
  preload.shellReady = () => shell.every((part) => part.isLoaded());
  return preload;
}

/** Starts the download for whichever route `path` leads to. */
export function preloadPath(routes, path) {
  const route = matchRoutes(routes, path)?.at(-1)?.route;
  route?.element?.props?.preload?.();
}

const INTENT_EVENTS = ['pointerover', 'focusin', 'touchstart'];

/**
 * Starts a page's download when the visitor points at, focuses or touches a
 * link to it. Costs no data for pages they never go near.
 */
export function preloadOnLinkIntent(routes) {
  const onIntent = (event) => {
    const link = event.target.closest?.('a[href^="/"]');
    if (link) preloadPath(routes, link.pathname);
  };
  INTENT_EVENTS.forEach((name) => document.addEventListener(name, onIntent, { passive: true }));
  return () => INTENT_EVENTS.forEach((name) => document.removeEventListener(name, onIntent));
}
