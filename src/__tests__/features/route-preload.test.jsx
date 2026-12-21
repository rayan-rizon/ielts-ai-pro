import React, { Suspense } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoutePreload, preloadableLazy } from '@/lib/routePreload';

afterEach(cleanup);

const makePage = (text) => preloadableLazy(async () => ({ default: () => <p>{text}</p> }));
const show = (Page) => (
  <Suspense fallback="placeholder">
    <Page />
  </Suspense>
);

describe('preloadable route code', () => {
  it('renders a preloaded page at once, without a placeholder', async () => {
    const Page = makePage('Dashboard');
    await Page.preload();
    render(show(Page));
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('still loads lazily when it was not preloaded', async () => {
    const Page = makePage('Reading');
    await act(async () => {
      render(show(Page));
    });
    expect(await screen.findByText('Reading')).toBeInTheDocument();
    expect(Page.isLoaded()).toBe(true);
  });

  it('keeps a failed head start quiet and leaves the real load to report it', async () => {
    const Page = preloadableLazy(vi.fn().mockRejectedValue(new Error('offline')));
    await expect(Page.preload()).resolves.toBeUndefined();
    expect(Page.isLoaded()).toBe(false);
  });

  it('reports the shell as ready only once every shell part has loaded', async () => {
    const Page = makePage('Page');
    const preload = createRoutePreload([makePage('Shell')], Page);
    expect(preload.shellReady()).toBe(false);
    await preload();
    expect(preload.shellReady()).toBe(true);
    expect(Page.isLoaded()).toBe(true);
  });
});
