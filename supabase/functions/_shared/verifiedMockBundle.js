// A verified mock test travels from the ielts-mock-author gate to the admin importer as a
// "verified bundle": the exact draft that passed verify-mock, a blind solve and a human review.
// The admin saves it as an inactive draft without re-running any model, so the verified
// explanations reach learners unchanged. The fingerprint detects edits made after verification.
export const VERIFIED_BUNDLE_FORMAT = 'ielts-ai-pro/verified-mock@1';
export const REVIEW_CHECKS = [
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

// Key-order-independent JSON, so the same draft always has the same fingerprint.
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`)
      .join(',')}}`;
  return JSON.stringify(value);
}

// cyrb53: fast 53-bit string hash. Edit detection, not a security boundary.
function cyrb53(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

export const draftFingerprint = (draft) => cyrb53(stableJson(draft));

const items = (draft) => draft.sections.flatMap((s) => s.groups.flatMap((g) => g.items));

// Answer highlights for the admin preview, from each item's exact evidence (NOT GIVEN has none).
function withHighlights(draft) {
  return {
    ...draft,
    sections: draft.sections.map((section) => {
      const byText = new Map();
      section.groups
        .flatMap((g) => g.items)
        .filter((it) => String(it.answer).trim().toUpperCase() !== 'NOT GIVEN')
        .forEach((it) => {
          const text = it.explanation.passage_highlight;
          byText.set(text, [...(byText.get(text) || []), it.number]);
        });
      return {
        ...section,
        highlights: [...byText].map(([text, question_numbers]) => ({ text, question_numbers })),
      };
    }),
  };
}

const blindAgreesOnAll = (blind, total) =>
  Boolean(blind) && blind.agreed === total && blind.total === total;

function assertGatePassed(draft, report = {}) {
  if (report.verdict !== 'PASS') throw new Error('The verify-mock report must be PASS.');
  if (report.fingerprint !== draftFingerprint(draft))
    throw new Error('The draft changed after it was verified; run verify-mock again.');
  const total = items(draft).length;
  const blind = (report.stats || {}).blind;
  if (!blindAgreesOnAll(blind, total))
    throw new Error(`The blind solve must agree on all ${total} questions.`);
}

function assertReviewed(review) {
  if (review?.decision !== 'approve' || !review.reviewer)
    throw new Error('A named reviewer must approve the test.');
  const missing = REVIEW_CHECKS.filter((k) => review.checks?.[k] !== true);
  if (missing.length) throw new Error(`Review checklist incomplete: ${missing.join(', ')}.`);
}

/** Build the bundle an admin can import. Throws unless every gate has passed. */
export function makeVerifiedBundle({ draft, report, review, skill, audioUrls = [] }) {
  assertGatePassed(draft, report);
  assertReviewed(review);
  const final = withHighlights(draft);
  return {
    format: VERIFIED_BUNDLE_FORMAT,
    skill,
    fingerprint: draftFingerprint(final),
    verification: {
      checkedAt: report.checkedAt || null,
      blind: report.stats.blind,
      meanOverlap: report.stats.meanOverlap,
    },
    review: { reviewer: review.reviewer, date: review.date },
    ...(skill === 'listening' ? { audioUrls } : {}),
    draft: final,
  };
}

// Source fields the admin modal validates: passages, questions and the exact answer key.
function sourceFields(draft) {
  return {
    passageText: draft.sections.map((s) => `${s.title}\n\n${s.content}`).join('\n\n'),
    questionText: items(draft)
      .map((it) => `${it.number}. ${it.text}`)
      .join('\n'),
    answerText: items(draft)
      .map((it) => `${it.number}. ${it.answer}`)
      .join('\n'),
    expectedQuestions: items(draft).length,
  };
}

const skillName = (skill) => (skill === 'listening' ? 'Listening' : 'Reading');

function parseBundle(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
}

// Each check returns a learner-safe reason, or '' when the bundle passes it.
const BUNDLE_CHECKS = [
  (bundle) =>
    bundle?.format === VERIFIED_BUNDLE_FORMAT && bundle.draft
      ? ''
      : 'This file is not a verified mock bundle. Run the ielts-mock-author gate first.',
  (bundle, testType) =>
    bundle.skill === testType
      ? ''
      : `This is a ${skillName(bundle.skill)} test; open the ${skillName(bundle.skill)} importer.`,
  (bundle) =>
    draftFingerprint(bundle.draft) === bundle.fingerprint
      ? ''
      : 'This bundle was altered after verification; rebuild it from the verified draft.',
];

/** Parse an uploaded bundle for the admin importer. Throws a learner-safe message on any problem. */
export function readVerifiedBundle(text, { testType }) {
  const bundle = parseBundle(text);
  for (const check of BUNDLE_CHECKS) {
    const reason = check(bundle, testType);
    if (reason) throw new Error(reason);
  }
  const audio = bundle.audioUrls ? { audioUrls: bundle.audioUrls } : {};
  return { draft: bundle.draft, input: { ...sourceFields(bundle.draft), ...audio } };
}
