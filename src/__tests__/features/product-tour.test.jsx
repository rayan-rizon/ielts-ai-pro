import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductTour from '@/features/dashboard/components/ProductTour';
import { placeTourCard } from '@/features/dashboard/lib/productTourPlacement';
import { buildProductTourSteps, getTourFirstTest } from '@/features/dashboard/lib/productTourSteps';
import {
  completeProductTour,
  hasQueuedProductTour,
  queueFirstRunProductTour,
  queueProductTour,
  readProductTourSession,
  requestProductTour,
} from '@/features/dashboard/lib/productTourStorage';

const SAM = { id: 'learner-1', full_name: 'sam Learner', weak_area: 'listening' };

function Page({ user, loaded }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <div id="root">
        <output aria-label="current route">{pathname}</output>
        <button type="button" onClick={() => navigate('/dashboard')}>
          Open dashboard
        </button>
        <button type="button" onClick={() => navigate('/reading')}>
          Leave
        </button>
        {loaded && pathname === '/dashboard' && <div data-tour="dashboard-stats">Stats</div>}
      </div>
      <ProductTour user={user} />
    </>
  );
}

function renderTour({ user = SAM, route = '/dashboard', loaded = true } = {}) {
  const tree = (isLoaded) => (
    <MemoryRouter initialEntries={[route]}>
      <Page user={user} loaded={isLoaded} />
    </MemoryRouter>
  );
  const view = render(tree(loaded));
  return { ...view, finishLoading: () => view.rerender(tree(true)) };
}

const click = (name) => fireEvent.click(screen.getByRole('button', { name, hidden: true }));
const route = () => screen.getByLabelText('current route').textContent;
const heading = () => screen.getByRole('dialog').querySelector('h2').textContent;
const wait = (ms) => act(() => vi.advanceTimersByTime(ms));

function setScreenWidth(width) {
  window.innerWidth = width;
  window.matchMedia = vi.fn(() => ({
    matches: width < 768,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  setScreenWidth(1280);
});
afterEach(() => vi.useRealTimers());

describe('when the tour opens', () => {
  it('queues only for a student finishing onboarding for the first time', () => {
    expect(queueFirstRunProductTour({ id: 'new', onboarding_completed: false })).toBe(true);
    expect(queueFirstRunProductTour({ id: 'returning', onboarding_completed: true })).toBe(false);
    expect(hasQueuedProductTour('new')).toBe(true);
    expect(hasQueuedProductTour('returning')).toBe(false);
  });

  it('never queues again after it was skipped or completed', () => {
    completeProductTour('learner-1');
    queueProductTour('learner-1');
    expect(hasQueuedProductTour('learner-1')).toBe(false);
  });

  it('waits for the dashboard to finish loading', () => {
    queueProductTour('learner-1');
    const { finishLoading } = renderTour({ loaded: false });
    wait(5000);
    expect(screen.queryByRole('dialog')).toBeNull();

    finishLoading();
    wait(300);
    expect(heading()).toBe('Welcome, Sam');
  });

  it('waits for another open dialog to close first', () => {
    queueProductTour('learner-1');
    const other = document.createElement('div');
    other.setAttribute('role', 'dialog');
    document.body.append(other);
    renderTour();
    wait(1000);
    expect(screen.queryByText('Welcome, Sam')).toBeNull();

    other.remove();
    wait(300);
    expect(heading()).toBe('Welcome, Sam');
  });

  it('stays queued when the student visits another page first, such as pricing', () => {
    queueProductTour('learner-1');
    renderTour({ route: '/pricing' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(hasQueuedProductTour('learner-1')).toBe(true);

    click('Open dashboard');
    wait(300);
    expect(heading()).toBe('Welcome, Sam');
  });

  it('can be replayed from the Quick tour button', () => {
    completeProductTour('learner-1');
    renderTour();
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => requestProductTour());
    expect(heading()).toBe('Welcome, Sam');
  });
});

describe('moving through the tour', () => {
  beforeEach(() => queueProductTour('learner-1'));

  it('stays on the dashboard and ends with the skill the student finds hardest', () => {
    renderTour();
    click('Show me around');
    const seen = [];
    while (screen.queryByRole('button', { name: 'Next' })) {
      seen.push(heading());
      expect(route()).toBe('/dashboard');
      click('Next');
    }
    expect(seen).toHaveLength(5);
    expect(heading()).toBe('Now try a test');

    click('Go to Listening');
    expect(route()).toBe('/listening');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(hasQueuedProductTour('learner-1')).toBe(false);
  });

  it('continues at the same step after a refresh', () => {
    const first = renderTour();
    click('Show me around');
    click('Next');
    const reached = heading();
    first.unmount();

    renderTour();
    expect(heading()).toBe(reached);
    expect(screen.getByRole('dialog')).toHaveTextContent('Step 2 of 5');
  });

  it('ends when the student leaves the dashboard part-way', () => {
    renderTour();
    click('Show me around');
    click('Leave');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(readProductTourSession('learner-1')).toBeNull();
    click('Open dashboard');
    wait(1000);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('supports the arrow keys and Escape', () => {
    renderTour();
    click('Show me around');
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog')).toHaveTextContent('Step 2 of 5');
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByRole('dialog')).toHaveTextContent('Step 1 of 5');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    wait(1000);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps Tab inside the dialog in both directions', () => {
    renderTour();
    const buttons = [...screen.getByRole('dialog').querySelectorAll('button')];
    buttons.at(-1).focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(buttons[0]).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(buttons.at(-1)).toHaveFocus();
    document.activeElement.blur();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(buttons[0]).toHaveFocus();
  });

  it('makes the page behind it unusable only while open', () => {
    const { container } = renderTour();
    const page = container.querySelector('#root');
    expect(page).toHaveAttribute('inert');
    click('Skip for now');
    expect(page).not.toHaveAttribute('inert');
  });
});

describe('tour content', () => {
  const ids = (user, options) => buildProductTourSteps(user, options).map((step) => step.id);

  it('leaves the locked panel out for free students', () => {
    expect(ids(SAM)).toEqual([
      'first-test',
      'progress',
      'mock-tests',
      'learning-tools',
      'study-plan',
    ]);
    expect(ids({ ...SAM, subscription_tier: 'pro' })).toContain('next-up');
  });

  it('points at the menu button on phones, where the sidebar is closed', () => {
    expect(ids(SAM, { isMobile: true })).toEqual(['first-test', 'progress', 'menu']);
  });

  it('falls back to Reading when no single skill was chosen', () => {
    expect(getTourFirstTest({ weak_area: 'all' })).toMatchObject({
      label: 'Reading',
      isChosen: false,
    });
    expect(getTourFirstTest(null).label).toBe('Reading');
  });
});

describe('card placement', () => {
  const card = { width: 330, height: 220 };
  const box = (left, top, width, height) => ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  });
  const overlaps = (a, b) =>
    a.left < b.right && a.left + card.width > b.left && a.top < b.bottom && a.top + 220 > b.top;

  it.each([
    ['sidebar row', box(12, 408, 231, 34), { width: 1280, height: 800 }],
    ['stat band', box(276, 123, 984, 76), { width: 1280, height: 800 }],
    ['right-hand panel', box(1023, 226, 237, 349), { width: 1280, height: 800 }],
    ['phone panel', box(12, 60, 366, 263), { width: 390, height: 780 }],
  ])('does not cover the %s', (_, target, viewport) => {
    const place = placeTourCard(target, card, viewport);
    expect(overlaps(place, target)).toBe(false);
    expect(place.top).toBeGreaterThanOrEqual(12);
    expect(place.top + card.height).toBeLessThanOrEqual(viewport.height - 12);
  });
});
