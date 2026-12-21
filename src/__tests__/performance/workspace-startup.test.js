import { afterEach, describe, expect, it, vi } from 'vitest';
import { startWorkspace } from '../../../shared/workspaceStartup';

const options = { url: 'https://example.test', anonKey: 'public' };

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.querySelectorAll('link[as="image"]').forEach((link) => link.remove());
  delete window.__workspaceSettings;
});

describe('workspace startup', () => {
  it('retains the live maintenance flag and requests only public fields', async () => {
    const fetchSettings = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ key: 'maintenance_mode', value: { enabled: true } }],
    });
    vi.stubGlobal('fetch', fetchSettings);
    startWorkspace(options);
    expect(await window.__workspaceSettings).toEqual({ maintenance_mode: { enabled: true } });
    const [endpoint, init] = fetchSettings.mock.calls[0];
    expect(endpoint.searchParams.get('select')).toBe('key,value');
    expect(init.cache).toBe('no-store');
  });

  it('leaves a signed-in session to the SDK', () => {
    localStorage.setItem('sb-example-auth-token', 'session');
    const fetchSettings = vi.fn();
    vi.stubGlobal('fetch', fetchSettings);
    startWorkspace(options);
    expect(fetchSettings).not.toHaveBeenCalled();
  });

  it('falls back to the SDK after an unsuccessful early request', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    startWorkspace(options);
    expect(await window.__workspaceSettings).toBeNull();
  });

  it('preloads just the current mobile theme', () => {
    vi.stubGlobal('matchMedia', (query) => ({ matches: query.includes('max-width') }));
    localStorage.setItem('vite-ui-theme', 'dark');
    startWorkspace({ posters: { 'dark-small': '/compact.webp' } });
    const links = document.querySelectorAll('link[rel="preload"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/compact.webp');
    links[0].remove();
  });

  it('preloads the completed exercise instead of frame zero for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    startWorkspace({
      posters: { 'light-small': '/frame.webp', 'light-small-still': '/answer.webp' },
    });
    const links = document.querySelectorAll('link[rel="preload"]');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/answer.webp');
  });
});
