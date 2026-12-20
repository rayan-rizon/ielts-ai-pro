import fs from 'node:fs';
import path from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const EXAM_PAGES = [
  'src/features/testing/reading/pages/ReadingTest.jsx',
  'src/features/testing/listening/pages/ListeningTest.jsx',
  'src/features/testing/writing/pages/WritingTask.jsx',
];

describe('exam page lock before the learner presses Start', () => {
  it.each(EXAM_PAGES)('%s passes a real boolean to inert', (page) => {
    const source = fs.readFileSync(path.resolve('.', page), 'utf8');
    expect(source).toContain('inert={isAwaitingStart}');
  });

  it('locks and unlocks an element through a boolean', () => {
    // React 19 reads inert="" as false, which would leave the exam usable.
    const { container, rerender } = render(<div inert={true} />);
    expect(container.firstChild.hasAttribute('inert')).toBe(true);
    rerender(<div inert={false} />);
    expect(container.firstChild.hasAttribute('inert')).toBe(false);
  });
});
