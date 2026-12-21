import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PremiumLoading from '@/components/ui/PremiumLoading';

const elapsed = () =>
  document.querySelector('[data-loader]')?.style.getPropertyValue('--loader-elapsed');

let now = 0;

beforeEach(() => {
  now += 60_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('full-page loader hand-off', () => {
  it('starts its animation from the beginning when nothing was loading', () => {
    render(<PremiumLoading />);
    expect(elapsed()).toBe('0ms');
  });

  it('continues the running animation when one loader replaces another', () => {
    const { rerender } = render(<PremiumLoading key="site-check" />);
    now += 700;
    rerender(<PremiumLoading key="session-check" />);
    expect(elapsed()).toBe('-700ms');
    now += 400;
    rerender(<PremiumLoading key="page-code" />);
    expect(elapsed()).toBe('-1100ms');
    expect(screen.getAllByText('Loading')).toHaveLength(1);
  });

  it('starts again for an unrelated load later on', () => {
    const { rerender } = render(<PremiumLoading key="first" />);
    now += 700;
    rerender(<p>Page</p>);
    now += 5000;
    rerender(<PremiumLoading key="second" />);
    expect(elapsed()).toBe('0ms');
  });
});
