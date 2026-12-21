import React from 'react';
import { render, screen } from '@testing-library/react';
import { LazyMotion, domAnimation } from 'framer-motion';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TestsGrid } from '@/features/testing/reading/ReadingGrid';
import { ListeningTestsGrid } from '@/features/testing/listening/ListeningGrid';
import { SpeakingTestsGrid } from '@/features/testing/speaking/SpeakingGrid';
import { WritingTestsGrid } from '@/features/testing/writing/WritingGrid';

/**
 * Switching a library tab used to fade the old cards out before the new ones
 * started fading in, so every switch took about 400 ms to show anything.
 * The new tab's cards must be on screen as soon as React renders them.
 */
const grids = [
  ['Reading', TestsGrid, 'grid'],
  ['Listening', ListeningTestsGrid, 'grid'],
  ['Speaking', SpeakingTestsGrid, 'grid'],
  ['Writing', WritingTestsGrid, 'grid'],
];

const props = (activeTab, searchQuery, viewMode) => ({
  filteredTests: [],
  sessions: [],
  testCounts: {},
  questionCounts: {},
  durations: {},
  wordLimits: {},
  userData: { id: 'u1' },
  isAdmin: false,
  hasMounted: true,
  activeTab,
  searchQuery,
  viewMode,
});

const wrap = (node) => (
  <MemoryRouter>
    <LazyMotion features={domAnimation}>{node}</LazyMotion>
  </MemoryRouter>
);

describe.each(grids)('%s library tab switch', (_name, Grid, viewMode) => {
  it('shows the new tab at once and drops the old one', () => {
    const { rerender } = render(wrap(<Grid {...props('all', 'alpha', viewMode)} />));
    expect(screen.getByText(/matching "alpha"/)).toBeInTheDocument();

    rerender(wrap(<Grid {...props('cambridge', 'beta', viewMode)} />));

    expect(screen.getByText(/matching "beta"/)).toBeInTheDocument();
    expect(screen.queryByText(/matching "alpha"/)).not.toBeInTheDocument();
  });
});
