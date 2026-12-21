// Self-contained so the preview can inline it before the React module graph.
export function startWorkspace({ url, anonKey, posters }) {
  function selectedTheme() {
    const saved = localStorage.getItem('vite-ui-theme') || 'light';
    if (saved !== 'system') return saved;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function preloadPoster() {
    const suffix = matchMedia('(max-width: 600px)').matches ? '-small' : '';
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches ? '-still' : '';
    const poster = document.createElement('link');
    poster.rel = 'preload';
    poster.as = 'image';
    poster.fetchPriority = 'high';
    poster.href = posters[selectedTheme() + suffix + still];
    document.head.append(poster);
  }

  async function publicSettings() {
    const endpoint = new URL('/rest/v1/system_settings?select=key,value', url);
    const response = await fetch(endpoint, {
      headers: { apikey: anonKey },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length) return null;
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  }

  try {
    if (posters) preloadPoster();
    if (!anonKey || !url) return;
    if (Object.keys(localStorage).some((key) => key.includes('auth-token'))) return;
    window.__workspaceSettings = publicSettings().catch(() => null);
  } catch {
    // Restricted storage uses the regular SDK query.
  }
}
