// Isolated preview with an additional noindex /v2 alias. Production serves only /.
import { build } from 'vite';

await build({
  mode: 'workspace',
  build: { outDir: 'node_modules/.cache/workspace-preview', emptyOutDir: true },
});
