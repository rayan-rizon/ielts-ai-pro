import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Component as WorkspaceRoute } from '@/features/core/components/workspace/WorkspaceRoute';

vi.mock('@/features/core/components/workspace/WorkspaceFilm', () => ({ default: () => null }));
vi.mock('@/features/core/components/workspace/WorkspacePreview', () => ({ default: () => null }));
vi.mock('@/features/core/components/workspace/FooterV2', () => ({ default: () => null }));
vi.mock('@/features/core/pages/LandingPage', () => ({
  default: ({ noIndex }) => <output>{noIndex ? 'noindex' : 'index'}</output>,
}));

describe('workspace search visibility', () => {
  it.each([
    ['/v2', 'noindex'],
    ['/v2#how-it-works', 'noindex'],
    ['/', 'index'],
    ['/?utm_source=example#pricing', 'index'],
  ])('sets the correct robots preference for %s', (url, directive) => {
    render(
      <MemoryRouter initialEntries={[url]}>
        <WorkspaceRoute />
      </MemoryRouter>
    );
    expect(screen.getByRole('status').textContent).toBe(directive);
  });
});
