import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';

// A cleanup once deleted one of these and the coach showed a broken image.
// Vitest runs from the project root.
const root = process.cwd();
const source = (file) => readFileSync(resolve(root, file), 'utf8');

describe('AI coach artwork files', () => {
  const variants = ['hero', 'small'];
  const parts = [
    ...source('src/features/ai-coach/components/WavingCoachArtwork.jsx').matchAll(
      /ava-(\w+)-\$\{variant\}\.webp/g
    ),
  ].map((m) => m[1]);
  const files = parts.flatMap((part) => variants.map((v) => `ava-${part}-${v}.webp`));
  files.push('ava.webp');

  it.each(files)('public/assets/ai-coach/%s exists', (file) => {
    expect(parts.length).toBeGreaterThan(0);
    expect(existsSync(resolve(root, 'public/assets/ai-coach', file))).toBe(true);
  });
});
