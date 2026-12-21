import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { startWorkspace } from '../shared/workspaceStartup.js';

import { createHash } from 'node:crypto';

// Generate the first stylesheet from the same design tokens and utility sources.
// WorkspaceRoute enables the full stylesheet after the entrance for SPA navigation.
async function criticalStyles() {
  const input = await readFile('src/index.css', 'utf8');
  const css = input.replace(
    "@source './**/*.{js,jsx,ts,tsx}';",
    `
    @source './features/core/components/{landing,workspace}/**/*.{js,jsx,ts,tsx}';
    @source './features/core/pages/{LandingPage,Error500}.jsx';
    @source './features/subscription/components/{PricingCard,pricingMotion}.jsx';
    @source './features/dashboard/components/panelStyles.js';
    @source './components/shared/{Logo,CookieConsent,MaintenanceScreen}.jsx';
    @source './components/ui/{button,PremiumLoading}.jsx';
  `
  );
  const result = await postcss([tailwind({ optimize: true })]).process(css, {
    from: resolve('src/landing-critical.css'),
  });
  return result.css;
}

function workspaceHints(html, output, env) {
  const files = output.map((item) => item.fileName);
  function asset(pattern) {
    const name = files.find((file) => pattern.test(file));
    if (!name) throw new Error('Missing workspace asset ' + pattern);
    return '/' + name;
  }
  const posters = Object.fromEntries(
    ['light', 'dark', 'light-small', 'dark-small']
      .flatMap((key) => [key, key + '-still'])
      .map((key) => [key, asset(new RegExp('/tour-' + key + '-[\\w-]{8}\\.webp$'))])
  );
  const config = JSON.stringify({
    url: env.VITE_SUPABASE_URL,
    anonKey: env.VITE_SUPABASE_ANON_KEY,
    posters,
  }).replaceAll('<', '\\u003c');
  const hints = output
    .filter((item) => item.type === 'chunk' && (item.isEntry || item.name === 'WorkspaceRoute'))
    .flatMap((item) => [item.fileName, ...item.imports]);
  const links = [...new Set(hints)]
    .filter((name) => !html.includes('href="/' + name + '"'))
    .map((name) => `<link rel="modulepreload" crossorigin href="/${name}">`)
    .join('\n');

  const css = asset(/\/WorkspaceRoute-[\w-]+\.css$/);
  return {
    startup: `(${startWorkspace.toString()})(${config})`,
    links: `${links}<link rel="preload" as="style" crossorigin href="${css}">`,
  };
}

// The SPA fallback also serves non-home URLs. Only request workspace assets
// on the homepage, leaving other routes on the complete application stylesheet.
function homeDocument(html, hints, css, preview) {
  const isHome = preview ? "['/v2','/v2/'].includes(location.pathname)" : "location.pathname==='/'";
  const page = html
    .replace(/<link\s+rel="preload"\s+href="\/fonts\/kalam[^>]+>/, '')
    .replace(/<link rel="shortcut icon"[^>]+>/, '')
    .replace(
      /<meta name="viewport"[^>]+>/,
      (viewport) =>
        viewport +
        `<template id="homepage-assets">${hints.links}<link rel="stylesheet" href="/${css}"></template>
        <script>if (${isHome}) {
          document.head.append(document.getElementById('homepage-assets').content);
          ${hints.startup}
        }</script>`
    )
    .replace(
      /<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)">/,
      (_, href) =>
        `<link rel="stylesheet" crossorigin disabled data-workspace-styles href="${href}">
       <script>
         const appSheet = document.querySelector('link[data-workspace-styles]');
         if (!(${isHome}) || location.hash) appSheet.disabled = false;
         else setTimeout(() => { if (appSheet.disabled) appSheet.disabled = false; }, 6000);
       </script><noscript><link rel="stylesheet" href="${href}"></noscript>`
    );
  if (!page.includes('data-workspace-styles') || !page.includes('__workspaceSettings')) {
    throw new Error('Unexpected homepage template. Verify styles and startup.');
  }
  return preview
    ? page.replace(/name="robots"\s+content="[^"]*"/, 'name="robots" content="noindex, follow"')
    : page;
}

export function workspaceBuild() {
  let config;
  return {
    name: 'workspace-homepage',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    async writeBundle(options, bundle) {
      const directory = options.dir;
      const html = await readFile(resolve(directory, 'index.html'), 'utf8');
      const styles = await criticalStyles();
      const hash = createHash('sha256').update(styles).digest('hex').slice(0, 12);
      const css = 'assets/homepage-' + hash + '.css';
      await writeFile(resolve(directory, css), styles);
      const hints = workspaceHints(html, Object.values(bundle), config.env);
      await writeFile(resolve(directory, 'index.html'), homeDocument(html, hints, css, false));
      if (config.mode !== 'workspace') return;
      const preview = homeDocument(html, hints, css, true);
      await mkdir(resolve(directory, 'v2'), { recursive: true });
      await writeFile(resolve(directory, 'v2/index.html'), preview);
      await writeFile(resolve(directory, 'v2.html'), preview);
    },
  };
}
