import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import DeferredSection from '@/features/core/components/landing/DeferredSection';
import { lazySection } from '@/features/core/components/landing/lazySection';

const chunkError = () => new TypeError('Failed to fetch dynamically imported module: /assets/X.js');
const read = (file) => fs.readFileSync(path.resolve(process.cwd(), file), 'utf8');

function Hello({ name }) {
  return <p>Hello {name}</p>;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('lazySection', () => {
  it('renders a preloaded section without a loading state', async () => {
    const Section = lazySection(() => Promise.resolve({ default: Hello }));
    await Section.preload();

    render(
      <React.Suspense fallback={<p>loading</p>}>
        <Section name="reader" />
      </React.Suspense>
    );

    expect(screen.getByText('Hello reader')).toBeInTheDocument();
    expect(screen.queryByText('loading')).not.toBeInTheDocument();
  });

  it('retries a dropped chunk request once before giving up', async () => {
    vi.useFakeTimers();
    const loader = vi
      .fn()
      .mockRejectedValueOnce(chunkError())
      .mockResolvedValueOnce({ default: Hello });
    const Section = lazySection(loader);

    const pending = Section.preload();
    await vi.advanceTimersByTimeAsync(800);

    await expect(pending).resolves.toEqual({ default: Hello });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('does not retry an error that is not a missing chunk', async () => {
    const loader = vi.fn().mockRejectedValue(new Error('boom'));
    const Section = lazySection(loader);

    await expect(Section.preload()).rejects.toThrow('boom');
    expect(loader).toHaveBeenCalledTimes(1);
  });
});

describe('DeferredSection', () => {
  it('holds its reserved height until it is near the viewport', () => {
    let trigger;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          trigger = callback;
        }
        observe() {}
        disconnect() {}
      }
    );

    const { container } = render(
      <DeferredSection id="pricing" reserve="min-h-[2270px]">
        <p>Plans</p>
      </DeferredSection>
    );
    const wrapper = container.querySelector('#pricing');
    expect(wrapper).toHaveClass('min-h-[2270px]');
    expect(screen.queryByText('Plans')).not.toBeInTheDocument();

    act(() => trigger([{ isIntersecting: true }]));

    expect(screen.getByText('Plans')).toBeInTheDocument();
    expect(wrapper).not.toHaveClass('min-h-[2270px]');
    vi.unstubAllGlobals();
  });

  it('offers a reload instead of crashing when a section chunk is gone', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() {
      throw chunkError();
    }

    render(
      <DeferredSection id="faq">
        <Broken />
      </DeferredSection>
    );

    expect(screen.getByText('This part of the page has been updated.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reload page/i })).toBeInTheDocument();
  });

  it('lets other errors reach the page error boundary', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() {
      throw new Error('real bug');
    }

    expect(() =>
      render(
        <DeferredSection id="faq">
          <Broken />
        </DeferredSection>
      )
    ).toThrow('real bug');
  });
});

describe('landing copy', () => {
  it('leaves the live AI quota numbers to the plan cards', () => {
    for (const file of ['src/features/core/pages/LandingPage.jsx', 'index.html']) {
      expect(read(file)).not.toMatch(/\d+ AI Writing evaluations? per month/i);
    }
  });

  it('makes no official-score claim and no fixed USD price in the comparison', () => {
    const text = read('src/features/core/components/landing/ComparisonSection.jsx');
    expect(text).not.toMatch(/Official band|Official IELTS/);
    expect(text).not.toMatch(/\$\d/);
  });
});

describe('section chunk ownership', () => {
  it('keeps the global reload away from landing section chunks only', async () => {
    const { ownChunkErrors } = await import('@/features/core/components/landing/lazySection');
    const { isChunkErrorHandledLocally } = await import('@/lib/chunkLoadRecovery');
    const failed = (file) =>
      new TypeError(`Failed to fetch dynamically imported module: https://x.test/assets/${file}`);

    const release = ownChunkErrors(['PricingSection', 'Footer']);
    expect(isChunkErrorHandledLocally(failed('PricingSection-CpAZuIfg.js'))).toBe(true);
    expect(isChunkErrorHandledLocally(failed('Login-abc123.js'))).toBe(false);
    expect(isChunkErrorHandledLocally(failed('FooterLinks-abc123.js'))).toBe(false);
    expect(isChunkErrorHandledLocally(new Error('PricingSection-x.js broke'))).toBe(false);

    release();
    expect(isChunkErrorHandledLocally(failed('PricingSection-CpAZuIfg.js'))).toBe(false);
  });
});
