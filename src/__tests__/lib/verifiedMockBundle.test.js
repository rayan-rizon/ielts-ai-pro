import { describe, expect, it } from 'vitest';
import {
  draftFingerprint,
  makeVerifiedBundle,
  readVerifiedBundle,
} from '../../../supabase/functions/_shared/verifiedMockBundle.js';
import { validateAiReadingInput } from '../../../supabase/functions/_shared/aiReadingInput.js';
import { validateAiReadingDraft } from '../../../supabase/functions/_shared/aiReadingDraft.js';
import { build } from '../../../.claude/skills/ielts-mock-author/scripts/test-fixture.mjs';

const CHECKS = {
  topicFair: true,
  factsPlausible: true,
  notGivenTrulyAbsent: true,
  falseIsContradiction: true,
  distractorsInText: true,
  noGiveawayDistractors: true,
  headingsMainIdea: true,
  listeningNatural: true,
  spellingKeyMatchesAudio: true,
  explanationsCorrect: true,
};
const setup = (skill = 'reading') => {
  const { draft } = build(skill);
  const report = {
    skill,
    verdict: 'PASS',
    fingerprint: draftFingerprint(draft),
    stats: { blind: { agreed: 40, total: 40 }, meanOverlap: 0.2 },
  };
  const review = {
    reviewer: 'Editor',
    date: '2026-12-02',
    decision: 'approve',
    checks: { ...CHECKS },
  };
  return { draft, report, review, skill };
};

describe('makeVerifiedBundle (publication gate)', () => {
  it('bundles a passed, blind-solved, approved draft with answer highlights', () => {
    const bundle = makeVerifiedBundle(setup());
    expect(bundle.format).toBe('ielts-ai-pro/verified-mock@1');
    const first = bundle.draft.sections[0];
    const covered = first.highlights.flatMap((h) => h.question_numbers);
    const answered = first.groups
      .flatMap((g) => g.items)
      .filter((it) => it.answer !== 'NOT GIVEN')
      .map((it) => it.number);
    expect(covered.sort((a, b) => a - b)).toEqual(answered);
    expect(bundle.fingerprint).toBe(draftFingerprint(bundle.draft));
  });

  it('refuses a draft whose verifier report failed', () => {
    const args = setup();
    args.report.verdict = 'FAIL';
    expect(() => makeVerifiedBundle(args)).toThrow(/PASS/);
  });

  it('refuses a draft edited after it was verified', () => {
    const args = setup();
    args.draft.sections[0].title = 'Edited later';
    expect(() => makeVerifiedBundle(args)).toThrow(/changed after/);
  });

  it('refuses without a full blind-solve agreement', () => {
    const args = setup();
    args.report.stats.blind = { agreed: 39, total: 40 };
    expect(() => makeVerifiedBundle(args)).toThrow(/blind/);
  });

  it('refuses without an approved, fully ticked human review', () => {
    const args = setup();
    args.review.checks.notGivenTrulyAbsent = false;
    expect(() => makeVerifiedBundle(args)).toThrow(/notGivenTrulyAbsent/);
  });
});

describe('readVerifiedBundle (admin import)', () => {
  it('returns a draft and source fields that pass the admin validators unchanged', () => {
    const bundle = makeVerifiedBundle(setup());
    const { draft, input } = readVerifiedBundle(JSON.stringify(bundle), { testType: 'reading' });
    const clean = validateAiReadingInput({ ...input, images: [] });
    expect(() => validateAiReadingDraft(draft, clean)).not.toThrow();
    expect(draft.sections[0].groups[0].items[0].explanation.trap).toBeTruthy();
  });

  it('rejects a bundle whose draft was altered', () => {
    const bundle = makeVerifiedBundle(setup());
    bundle.draft.sections[0].groups[0].items[0].answer = 'FALSE';
    expect(() => readVerifiedBundle(JSON.stringify(bundle), { testType: 'reading' })).toThrow(
      /altered/
    );
  });

  it('rejects a Listening bundle in the Reading importer', () => {
    const bundle = makeVerifiedBundle(setup('listening'));
    expect(() => readVerifiedBundle(JSON.stringify(bundle), { testType: 'reading' })).toThrow(
      /Listening/
    );
  });

  it('rejects files that are not verified bundles', () => {
    expect(() => readVerifiedBundle('{"version":1}', { testType: 'reading' })).toThrow(/verified/);
    expect(() => readVerifiedBundle('not json', { testType: 'reading' })).toThrow(/JSON/);
  });
});
