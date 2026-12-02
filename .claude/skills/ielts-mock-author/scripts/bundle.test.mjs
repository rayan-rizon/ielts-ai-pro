// node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./bundle.mjs', import.meta.url));
import { build } from './test-fixture.mjs';
import { verifyMock } from './verify-mock.mjs';

const REVIEW_CHECKS = [
  'topicFair',
  'factsPlausible',
  'notGivenTrulyAbsent',
  'falseIsContradiction',
  'distractorsInText',
  'noGiveawayDistractors',
  'headingsMainIdea',
  'listeningNatural',
  'spellingKeyMatchesAudio',
  'explanationsCorrect',
];

function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'bundle-'));
  const { draft, blind } = build('reading');
  const report = { skill: 'reading', ...verifyMock(draft, { skill: 'reading', blind }) };
  const blueprint = {
    skill: 'reading',
    title: 'Fixture',
    sections: [
      {
        topic: 'deep-sea mining',
        types: ['true_false_not_given', 'sentence_completion', 'multiple_choice'],
      },
      { topic: 'bicycle history', types: ['matching_headings', 'matching_features'] },
      {
        topic: 'sleep and memory',
        types: ['yes_no_not_given', 'multiple_choice', 'sentence_completion'],
      },
    ],
  };
  const files = {
    draft,
    report,
    blueprint,
    review: {
      reviewer: 'Editor',
      decision: 'approve',
      checks: Object.fromEntries(REVIEW_CHECKS.map((k) => [k, true])),
    },
  };
  for (const [name, value] of Object.entries(files))
    writeFileSync(join(dir, `${name}.json`), JSON.stringify(value));
  return dir;
}

const bundle = (dir, out) =>
  spawnSync(
    process.execPath,
    [
      SCRIPT,
      join(dir, 'draft.json'),
      join(dir, 'report.json'),
      join(dir, 'review.json'),
      join(dir, out),
      '--blueprint',
      join(dir, 'blueprint.json'),
      '--ledger',
      join(dir, 'ledger.json'),
    ],
    { encoding: 'utf8' }
  );

test('bundling records the test in the variety ledger', () => {
  const dir = workspace();
  const r = bundle(dir, 'one.json');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(JSON.parse(readFileSync(join(dir, 'ledger.json'), 'utf8')).length, 1);
});

test('a second test with the same topics and layout is refused', () => {
  const dir = workspace();
  bundle(dir, 'one.json');
  const r = bundle(dir, 'two.json');
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /topic|layout/);
  assert.ok(!existsSync(join(dir, 'two.json')));
});

test('bundling without a blueprint is refused', () => {
  const dir = workspace();
  const r = spawnSync(
    process.execPath,
    [
      SCRIPT,
      join(dir, 'draft.json'),
      join(dir, 'report.json'),
      join(dir, 'review.json'),
      join(dir, 'x.json'),
    ],
    { encoding: 'utf8' }
  );
  assert.notEqual(r.status, 0);
  assert.ok(!existsSync(join(dir, 'x.json')));
});
