import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { sentryDataCollection } from '@/lib/sentryPrivacy';

describe('Sentry data collection', () => {
  it('keeps learner content and identity out of error reports', () => {
    expect(sentryDataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      databaseQueryData: false,
      queues: false,
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      graphQL: { document: false, variables: false },
    });
  });

  it('is passed to Sentry.init, because leaving it out collects everything', () => {
    const entry = fs.readFileSync(path.resolve('.', 'src/main.tsx'), 'utf8');
    expect(entry).toContain('dataCollection: sentryDataCollection');
  });
});
