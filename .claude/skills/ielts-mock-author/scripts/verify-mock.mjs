#!/usr/bin/env node
// Publication gate for original IELTS mock tests.
//
//   node .claude/skills/ielts-mock-author/scripts/verify-mock.mjs <draft.json> \
//     --skill reading|listening [--blind answers.json] [--sources dir] [--out report.json]
//
// Exit 0 = PASS (publishable once a human signs off), 1 = FAIL, 2 = usage error.
// Layer 1 reuses the production importers' own validators (Reading or Listening), so a PASS here
// also saves cleanly; free answers are checked against production scoring.
// Every threshold is justified in references/research-findings.md.
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkGroup, BOOLEAN, CHOICE, isFree } from './item-rules.mjs';
import { listeningChecks } from './listening-rules.mjs';
import { answerId, longestSharedRun, mean, wordCount } from './text-utils.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const shared = (file) => import(join(ROOT, 'supabase/functions/_shared', file));
const { validateAiReadingDraft } = await shared('aiReadingValidation.js');
const { validateAiListeningDraft } = await shared('aiListeningDraft.js');
const scoring = await shared('objective-scoring/answerValidation.js');
const { draftFingerprint } = await shared('verifiedMockBundle.js');

export const LIMITS = {
  reading: {
    sections: 3,
    perSection: [
      [13, 13],
      [13, 13],
      [14, 14],
    ],
    words: [
      [700, 900],
      [750, 950],
      [800, 950],
    ], // official maximum 950 (Green & Hawkey)
    totalWords: [2150, 2750], // ielts.org
    minTypesPerSection: 2,
    minTypesPerTest: 5,
    meanOverlapBySection: [0.4, 0.35, 0.3],
  },
  listening: {
    sections: 4,
    perSection: [
      [10, 10],
      [10, 10],
      [10, 10],
      [10, 10],
    ],
    words: [
      [500, 750],
      [600, 800],
      [600, 820],
      [600, 800],
    ], // measured means 611/708/713/677
    totalWords: [2300, 3170],
    minTypesPerSection: 1,
    minTypesPerTest: 3, // completion, MCQ, matching (maps are matching)
    meanOverlapBySection: [0.6, 0.5, 0.5, 0.6],
  },
  testOverlapMeanMax: 0.45, // published tests: mean 0.25
  maxMcqLetterShare: 0.4,
  minLetteredParagraphs: 4,
  copyNgram: 10,
};

const outside = (value, [lo, hi]) => value < lo || value > hi;

// ---------- Layer 1: production validators ----------
function validateSchema(base, draft) {
  const L = LIMITS[base.skill];
  try {
    const clean =
      base.skill === 'listening'
        ? validateAiListeningDraft(draft, { expectedQuestions: 40 })
        : validateAiReadingDraft(draft, {
            expectedQuestions: 40,
            maxSections: L.sections,
            answerSource: 'inferred',
          });
    if (clean.sections.length === L.sections) return clean;
    base.fail(
      'sections',
      `${base.skill} needs ${L.sections} sections; found ${clean.sections.length}.`
    );
  } catch (error) {
    base.fail('schema', error.message);
  }
  return null;
}

// ---------- Layer 2: sections ----------
function checkSectionShape(ctx, summary, si) {
  const L = LIMITS[ctx.skill];
  const { S } = ctx;
  const words = L.words[si];
  if (outside(summary.words, words))
    ctx.fail('length', `${S}: ${summary.words} words; keep ${words[0]}–${words[1]}.`);
  if (outside(summary.questions, L.perSection[si]))
    ctx.fail('count', `${S}: ${summary.questions} questions; needs ${L.perSection[si][0]}.`);
  if (summary.types.length < L.minTypesPerSection)
    ctx.fail(
      'variety',
      `${S} uses ${summary.types.length} question type(s); need ${L.minTypesPerSection}+.`
    );
}

function checkSectionParaphrase(ctx, summary, si) {
  const limit = LIMITS[ctx.skill].meanOverlapBySection[si];
  const m = mean(ctx.sectionOverlaps);
  summary.meanOverlap = m == null ? null : +m.toFixed(2);
  if (m != null && m > limit)
    ctx.fail(
      'paraphrase',
      `${ctx.S}: mean question↔evidence overlap ${m.toFixed(2)}; keep ≤ ${limit}.`
    );
}

// Headings and "which paragraph contains…" need lettered paragraphs (A, B, C…) in the passage.
function checkLetteredParagraphs(ctx, section) {
  const needsLetters = section.groups.some(
    (g) =>
      g.type === 'matching_headings' ||
      (g.type === 'matching_features' && (g.options || []).every((o) => /^[A-H]$/.test(o)))
  );
  if (!needsLetters) return;
  const labels = (section.content.match(/(?:^|\n\n)[A-H] /g) || []).length;
  if (labels < LIMITS.minLetteredParagraphs)
    ctx.fail(
      'paragraphs',
      `${ctx.S}: a paragraph-matching task needs lettered paragraphs ("A …", "B …" each starting a paragraph); found ${labels}.`
    );
}

function checkSection(base, section, rawSection, si) {
  const S = base.skill === 'reading' ? `Passage ${si + 1}` : `Part ${si + 1}`;
  const ctx = { ...base, S, passage: section.content, sectionOverlaps: [] };
  const types = [...new Set(section.groups.map((g) => g.type))];
  types.forEach((t) => base.allTypes.add(t));
  const summary = {
    section: si + 1,
    words: wordCount(section.content),
    questions: section.groups.reduce((n, g) => n + g.items.length, 0),
    types,
  };
  base.stats.perSection.push(summary);
  checkSectionShape(ctx, summary, si);
  section.groups.forEach((group, gi) => checkGroup(ctx, group, rawSection.groups[gi]));
  checkSectionParaphrase(ctx, summary, si);
  if (base.skill === 'reading') checkLetteredParagraphs(ctx, section);
  else listeningChecks(ctx, section, si);
}

// ---------- Layer 2: whole test ----------
function checkRequiredReadingTypes(base) {
  const types = [...base.allTypes];
  const missing = [
    !types.some((t) => BOOLEAN[t]) && 'a T/F/NG or Y/N/NG task',
    !types.some((t) => CHOICE.has(t) && t !== 'multiple_choice') && 'a matching task',
    !types.some(isFree) && 'a completion task',
  ].filter(Boolean);
  if (missing.length) base.fail('variety', `Reading tests need ${missing.join(', ')}.`);
}

function checkMcqLetters(base) {
  const letters = base.stats.mcqLetters;
  const total = Object.values(letters).reduce((a, b) => a + b, 0);
  if (total < 5) return;
  Object.entries(letters)
    .filter(([, v]) => v / total > LIMITS.maxMcqLetterShare)
    .forEach(([k, v]) =>
      base.warn(
        'letters',
        `MCQ key "${k}" is ${Math.round((v / total) * 100)}% of single-answer MCQs; spread the keys.`
      )
    );
}

function checkTest(base, clean) {
  const L = LIMITS[base.skill];
  const { stats } = base;
  if (base.allTypes.size < L.minTypesPerTest)
    base.fail(
      'variety',
      `Test uses ${base.allTypes.size} question types; need ${L.minTypesPerTest}+.`
    );
  if (base.skill === 'reading') checkRequiredReadingTypes(base);
  const total = clean.sections.reduce((n, s) => n + wordCount(s.content), 0);
  stats.totalWords = total;
  if (outside(total, L.totalWords))
    base.fail(
      'length',
      `Test total is ${total} words; keep ${L.totalWords[0]}–${L.totalWords[1]}.`
    );
  const m = mean(stats.overlaps) ?? 0;
  stats.meanOverlap = +m.toFixed(2);
  if (m > LIMITS.testOverlapMeanMax)
    base.fail(
      'paraphrase',
      `Mean question↔evidence overlap is ${Math.round(m * 100)}%; published tests sit near 25%.`
    );
  checkMcqLetters(base);
}

// ---------- Layer 3: independent blind solve ----------
// Choose-TWO/THREE answers may come in any order, as in IELTS scoring.
function groupDisagreements(group, blind) {
  // Same matching rules learners get: production scoring, plus the literal key.
  const accepts = (key, got) =>
    answerId(key) === answerId(got) || scoring.isAnswerCorrect(got, key);
  if (group.select_count > 1) {
    const keys = group.items.map((it) => answerId(it.answer)).sort();
    const got = group.items.map((it) => answerId(blind[it.number] ?? '')).sort();
    return keys.join() === got.join() ? [] : group.items;
  }
  return group.items.filter((it) => !accepts(it.answer, blind[it.number] ?? ''));
}

function checkBlind(base, clean, blind) {
  if (!blind) {
    base.fail(
      'blind-solve',
      'No blind-solve answers (--blind). Every item must be solved independently before publishing.'
    );
    return;
  }
  const groups = clean.sections.flatMap((s) => s.groups);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const disagree = groups.flatMap((g) => groupDisagreements(g, blind));
  base.stats.blind = { agreed: total - disagree.length, total };
  disagree.forEach((it) =>
    base.fail(
      'blind-solve',
      `Q${it.number}: key "${it.answer}", blind solver "${blind[it.number] ?? '—'}". Ambiguous or wrong; rewrite.`
    )
  );
}

// ---------- Layer 4: originality against research notes ----------
function checkOriginality(base, clean, sources) {
  if (!sources.length)
    base.warn('originality', 'No --sources supplied; copying from research notes was not checked.');
  for (const src of sources)
    clean.sections.forEach((s, i) => {
      const run = longestSharedRun(s.content, src.text, LIMITS.copyNgram);
      if (run)
        base.fail(
          'originality',
          `Section ${i + 1} copies a ${LIMITS.copyNgram}-word run from ${src.name}: "${run}".`
        );
    });
}

export function verifyMock(draft, { skill = 'reading', blind = null, sources = [] } = {}) {
  const fails = [];
  const warns = [];
  const stats = { overlaps: [], perSection: [], mcqLetters: {}, blind: null, trapRate: [] };
  const base = {
    skill,
    stats,
    scoring,
    allTypes: new Set(),
    fail: (code, msg) => fails.push({ code, msg }),
    warn: (code, msg) => warns.push({ code, msg }),
  };
  const clean = validateSchema(base, draft);
  if (clean) {
    clean.sections.forEach((s, si) => checkSection(base, s, draft.sections[si], si));
    checkTest(base, clean);
    checkBlind(base, clean, blind);
    checkOriginality(base, clean, sources);
  }
  // The fingerprint ties this verdict to this exact draft; bundle.mjs refuses any other.
  return {
    verdict: fails.length ? 'FAIL' : 'PASS',
    fingerprint: draftFingerprint(draft),
    fails,
    warns,
    stats,
  };
}

// ---------- CLI ----------
function readSources(dir) {
  if (!dir) return [];
  return readdirSync(dir)
    .filter((f) => /\.(txt|md)$/i.test(f) && statSync(join(dir, f)).isFile())
    .map((f) => ({ name: f, text: readFileSync(join(dir, f), 'utf8') }));
}

function printReport(report) {
  const b = report.stats.blind;
  const blindText = b ? `${b.agreed}/${b.total}` : 'missing';
  console.log(
    `${report.verdict}  ${report.skill}  fails=${report.fails.length} warns=${report.warns.length}  meanOverlap=${report.stats.meanOverlap ?? '-'}  blind=${blindText}`
  );
  report.fails.forEach((f) => console.log(`  FAIL [${f.code}] ${f.msg}`));
  report.warns.forEach((w) => console.log(`  warn [${w.code}] ${w.msg}`));
}

const readJson = (path) => (path ? JSON.parse(readFileSync(path, 'utf8')) : null);

function main(args) {
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const file = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
  const skill = opt('--skill') || 'reading';
  if (!file || !LIMITS[skill]) {
    console.error(
      'Usage: verify-mock.mjs <draft.json> --skill reading|listening [--blind answers.json] [--sources dir] [--out report.json]'
    );
    return 2;
  }
  const result = verifyMock(readJson(file), {
    skill,
    blind: readJson(opt('--blind')),
    sources: readSources(opt('--sources')),
  });
  const report = { file, skill, checkedAt: new Date().toISOString(), ...result };
  if (opt('--out')) writeFileSync(opt('--out'), JSON.stringify(report, null, 2));
  printReport(report);
  return report.verdict === 'PASS' ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exit(main(process.argv.slice(2)));
