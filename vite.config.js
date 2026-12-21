import { defineConfig, loadEnv } from 'vite';
import { workspaceBuild } from './scripts/workspaceBuild.mjs';
import react from '@vitejs/plugin-react';
import { signupAttributionScript } from './shared/signupAttributionCapture.js';
import path from 'path';

const { VITE_SUPABASE_URL, LOCAL_EDGE_FUNCTIONS_URL, LOCAL_EDGE_FUNCTIONS } = loadEnv(
  'development',
  '.',
  ''
);
const SUPABASE_PROXY_TARGET = VITE_SUPABASE_URL?.replace(/\/$/, '');

// Development only: send the listed functions to `npm run edge:local` so a
// change can be tried before it is deployed. Every other function keeps going
// to the hosted project. Unset LOCAL_EDGE_FUNCTIONS_URL to turn it off.
const LOCAL_EDGE_TARGET = LOCAL_EDGE_FUNCTIONS_URL?.replace(/\/$/, '');
const LOCAL_EDGE_NAMES = LOCAL_EDGE_TARGET
  ? (LOCAL_EDGE_FUNCTIONS || 'processSpeakingSessionV2,synthesizePracticeSpeech')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean)
  : [];
const localEdgeProxy = Object.fromEntries(
  LOCAL_EDGE_NAMES.map((name) => [
    `/__supabase/functions/${name}`,
    {
      target: LOCAL_EDGE_TARGET,
      changeOrigin: true,
      headers: { origin: 'https://ieltsai.pro' },
      rewrite: (requestPath) => requestPath.replace(/^\/__supabase\/functions/, '/functions/v1'),
    },
  ])
);

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    workspaceBuild(),
    {
      name: 'workspace-development-startup',
      apply: 'serve',
      transformIndexHtml(html, context) {
        const path = context.originalUrl?.split('?')[0];
        if (!['/', '/v2', '/v2/'].includes(path)) return html;
        return [
          {
            tag: 'script',
            attrs: { type: 'module', src: '/src/features/core/components/workspace/devStartup.js' },
            injectTo: 'head',
          },
        ];
      },
    },
    {
      name: 'signup-attribution-first-paint',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html.replace('/* SIGNUP_ATTRIBUTION_CAPTURE */', signupAttributionScript),
      },
    },
    {
      // Importing just the panel tokens does not require the interactive widgets.
      name: 'panel-style-exports',
      transform(code, id) {
        if (id.endsWith('/features/dashboard/components/primitives.jsx')) {
          return { code, map: null, moduleSideEffects: false };
        }
      },
    },
    react(),
  ],
  server: {
    // Keep the development relay local. Vite's default host allowlist accepts
    // loopback development without accepting arbitrary Host headers.
    // Production Edge Functions deliberately reject loopback origins. This
    // development-only proxy preserves that boundary while letting the local
    // app call the same deployed functions through a same-origin request.
    ...(SUPABASE_PROXY_TARGET
      ? {
          proxy: {
            // More specific local routes first; Vite matches in key order.
            ...localEdgeProxy,
            '/__supabase/functions': {
              target: SUPABASE_PROXY_TARGET,
              changeOrigin: true,
              headers: {
                origin: 'https://ieltsai.pro',
              },
              rewrite: (requestPath) =>
                requestPath.replace(/^\/__supabase\/functions/, '/functions/v1'),
            },
          },
        }
      : {}),
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      react: path.resolve(import.meta.dirname, './node_modules/react'),
      'react-dom': path.resolve(import.meta.dirname, './node_modules/react-dom'),
    },
    dedupe: ['react', 'react-dom'],
    extensions: ['.mjs', '.js', '.jsx', '.ts', '.tsx', '.json'],
  },
  optimizeDeps: {
    include: ['pdfjs-dist'],
    rolldownOptions: {
      moduleTypes: {
        '.js': 'jsx',
      },
    },
  },
  build: {
    // Do not publish production source maps with the static site. Vercel serves
    // every file in dist/assets publicly, so `hidden` still exposed the maps to
    // anyone who knew an asset filename.
    sourcemap: false,
    target: 'esnext',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1000,
    modulePreload: {
      resolveDependencies: (filename, deps) => {
        return deps.filter((dep) => {
          // Exclude heavy chunks from eager preloading
          const excludeKeywords = [
            'chart-vendor',
            'supabase-vendor',
            'zod-vendor',
            'sanitize-vendor',
            'query-vendor',
            'helmet-vendor',
            'radix-vendor',
            'pdf-vendor',
            'pdf-export-vendor',
            'editor-vendor',
            'lucide-vendor',
            'framer-vendor',
          ];
          return !excludeKeywords.some((keyword) => dep.includes(keyword));
        });
      },
    },
    minify: 'terser',
    terserOptions: {
      compress: {
        passes: 2,
        drop_console: true,
        drop_debugger: true,
        pure_getters: true,
        unsafe_arrows: true,
      },
    },
    rolldownOptions: {
      output: {
        // Assign shared entry dependencies before lazy libraries can pull them
        // into their own chunks and force charts or PDF exports onto every route.
        codeSplitting: {
          groups: [
            {
              debugName: 'entry dependencies',
              priority: 10,
              name(id) {
                const chunk = vendorChunk(id);
                return chunk === 'react-vendor' || chunk === 'vite-preload-helper' ? chunk : null;
              },
            },
            { debugName: 'vendor libraries', name: vendorChunk },
          ],
        },
      },
    },
  },
});

function vendorChunk(id) {
  // Vite's `__vitePreload` helper (\0vite/preload-helper.js) is a tiny
  // virtual module that the entry chunk and every lazy route import
  // depend on. It lives outside node_modules, so it fell through this
  // function and Rollup was free to park it in whichever chunk claimed
  // it first — in practice pdf-export-vendor. The entry then had to
  // statically import 125 KB (386 KB unzipped) of jsPDF on every page
  // load just to reach the helper, and Lighthouse measured that chunk
  // as 86% unused on the landing page. Pin it to its own chunk for the
  // same reason clsx and prop-types are pinned below.
  if (id.includes('vite/preload-helper')) {
    return 'vite-preload-helper';
  }
  if (id.includes('node_modules')) {
    // Small shared helpers must be split before larger vendors that also import them.
    // Otherwise Rollup can place them inside a heavy async chunk, forcing the entry
    // bundle to download that chunk just for clsx/PropTypes.
    if (
      id.includes('/node_modules/clsx/') ||
      id.includes('/node_modules/tailwind-merge/') ||
      id.includes('/node_modules/class-variance-authority/')
    ) {
      return 'ui-utils-vendor';
    }
    if (id.includes('/node_modules/prop-types/')) {
      return 'prop-types-vendor';
    }
    if (id.includes('/node_modules/@babel/runtime/')) {
      return 'babel-runtime-vendor';
    }
    // Must be checked before the generic React rule because the package path
    // contains "react/" as part of "lucide-react/".
    if (id.includes('/node_modules/lucide-react/')) {
      return 'lucide-vendor';
    }
    // Core React - always needed
    if (
      id.includes('/node_modules/react/') ||
      id.includes('/node_modules/react-dom/') ||
      id.includes('/node_modules/react-router') ||
      id.includes('/node_modules/react-router-dom/')
    ) {
      return 'react-vendor';
    }
    // PDF.js - heavy library, only needed in specific pages
    if (id.includes('pdfjs-dist')) {
      return 'pdf-vendor';
    }
    // jsPDF is loaded only for result/export flows; keep it out of
    // shared PDF viewer and application chunks.
    if (id.includes('/node_modules/jspdf/')) {
      return 'pdf-export-vendor';
    }
    // TanStack Query - data fetching
    if (id.includes('@tanstack/react-query')) {
      return 'query-vendor';
    }
    // Editor dependencies - only needed in specific components
    if (
      id.includes('lexical') ||
      id.includes('prismjs') ||
      id.includes('react-quill-new') ||
      id.includes('/quill/')
    ) {
      return 'editor-vendor';
    }
    // Chart and visualization libraries
    if (id.includes('recharts') || id.includes('chart.js')) {
      return 'chart-vendor';
    }
    // Utility libraries
    if (id.includes('zod') || id.includes('date-fns')) {
      return 'utils-vendor';
    }
    // Sanitization
    if (id.includes('dompurify') || id.includes('sanitize')) {
      return 'sanitize-vendor';
    }

    // Supabase client MUST be lazily loaded, but it's okay to group its internal chunks
    if (id.includes('supabase-js')) {
      return 'supabase-vendor';
    }
    // The critical Button only needs Radix Slot. Keep it out of the much
    // larger async primitives chunk so the landing page does not download
    // every dialog/select/menu implementation just to render a button.
    if (
      id.includes('/node_modules/@radix-ui/react-slot/') ||
      id.includes('/node_modules/@radix-ui/react-compose-refs/')
    ) {
      return 'radix-slot-vendor';
    }
    // Leave the remaining Radix primitives with their route-level chunks.
    // A single manual Radix chunk pulled unrelated shared helpers into the
    // Supabase dependency path and made the whole UI library load at startup.
    // Framer Motion - used for animations across the app
    if (id.includes('framer-motion')) {
      return 'framer-vendor';
    }
    // React Helmet - SEO meta tags
    if (id.includes('react-helmet')) {
      return 'helmet-vendor';
    }
  }
}
