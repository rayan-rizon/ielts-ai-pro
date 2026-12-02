#!/usr/bin/env node
// Every new mock test must differ from the ones already made: new topics, a new question-type
// layout, new Listening situations, and a new map. The ledger (.mock-bank/ledger.json, git-ignored)
// remembers each bundled test's blueprint.
//
//   node variety-check.mjs check  <blueprint.json> [--ledger .mock-bank/ledger.json]
//   node variety-check.mjs record <blueprint.json> [--ledger .mock-bank/ledger.json]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentWords } from './text-utils.mjs';

export const VARIETY_LIMITS = {
  topicOverlap: 0.5, // share of the smaller topic's key words found in the other
  placeOverlap: 0.5,
  situationWindow: 3, // a Listening part may not reuse its situation from the last 3 tests
  namesWindow: 5,
  layoutWindow: 3, // warn when a section repeats its type mix from the last 3 tests
  voicesWindow: 1, // warn only when an actor voice repeats from the immediately previous Listening test (owner: occasional repeats are fine)
};

const words = (s) => new Set(contentWords(s || ''));
const shareOfSmaller = (a, b) => {
  const [x, y] = a.size <= b.size ? [a, b] : [b, a];
  if (!x.size) return 0;
  let shared = 0;
  x.forEach((w) => y.has(w) && shared++);
  return shared / x.size;
};
const lower = (list = []) => list.map((s) => String(s).toLowerCase().trim());
const layoutOf = (sections) => sections.map((s) => (s.types || []).join('+')).join(' | ');

/** What the ledger keeps about a test: enough to spot repeats, nothing learners see. */
export function ledgerEntry(blueprint, recordedAt = new Date().toISOString()) {
  return {
    skill: blueprint.skill,
    title: blueprint.title,
    recordedAt,
    layout: layoutOf(blueprint.sections),
    sections: blueprint.sections.map((s) => ({
      topic: s.topic,
      category: s.category || null,
      types: s.types || [],
      accent: s.accent || null,
      voices: s.voices || [],
      names: s.names || [],
      map: s.map || null,
    })),
  };
}

function checkTopics(next, ledger, out) {
  const used = ledger.flatMap((e) => e.sections.map((s) => ({ topic: s.topic, title: e.title })));
  next.sections.forEach((s, i) => {
    const clash = used.find(
      (u) => shareOfSmaller(words(s.topic), words(u.topic)) >= VARIETY_LIMITS.topicOverlap
    );
    if (clash)
      out.fail(
        'topic',
        `Section ${i + 1} topic "${s.topic}" repeats "${clash.topic}" from "${clash.title}".`
      );
  });
}

function checkLayout(next, ledger, out) {
  const layout = layoutOf(next.sections);
  if (!next.sections.some((s) => (s.types || []).length)) return; // Writing/Speaking: topics only
  const same = ledger.find((e) => e.layout === layout);
  if (same)
    out.fail(
      'layout',
      `The question-type layout is identical to "${same.title}"; change the task mix.`
    );
  const recent = ledger.slice(-VARIETY_LIMITS.layoutWindow);
  next.sections.forEach((s, i) => {
    const mix = (s.types || []).join('+');
    if (recent.some((e) => e.sections[i] && e.sections[i].types.join('+') === mix))
      out.warn('layout', `Section ${i + 1} repeats its type mix (${mix}) from a recent test.`);
  });
}

// Same kind of place and the same starting point, or mostly the same places, is the same map.
function sameMap(a, b) {
  if (a.kind !== b.kind) return false;
  const sameAnchor = lower([a.anchor])[0] === lower([b.anchor])[0];
  const places = shareOfSmaller(new Set(lower(a.places)), new Set(lower(b.places)));
  return sameAnchor || places >= VARIETY_LIMITS.placeOverlap;
}

function checkMaps(next, ledger, out) {
  const previous = ledger.flatMap((e) =>
    e.sections.filter((s) => s.map).map((s) => ({ map: s.map, title: e.title }))
  );
  next.sections.forEach((s, i) => {
    if (!s.map) return;
    const clash = previous.find((p) => sameMap(s.map, p.map));
    if (clash)
      out.fail(
        'map',
        `Part ${i + 1}'s ${s.map.kind} map from "${s.map.anchor}" repeats the map in "${clash.title}"; use a different kind of place, anchor and places.`
      );
  });
}

function checkSituations(next, ledger, out) {
  const recent = ledger.slice(-VARIETY_LIMITS.situationWindow);
  next.sections.forEach((s, i) => {
    if (!s.category) return;
    if (recent.some((e) => e.sections[i]?.category === s.category))
      out.fail(
        'situation',
        `Part ${i + 1} uses the "${s.category}" situation again; rotate to another (see listening-item-spec.md).`
      );
  });
}

function checkNames(next, ledger, out) {
  const recent = new Set(
    ledger
      .slice(-VARIETY_LIMITS.namesWindow)
      .flatMap((e) => e.sections.flatMap((s) => lower(s.names)))
  );
  const reused = next.sections.flatMap((s) => lower(s.names)).filter((n) => recent.has(n));
  if (reused.length)
    out.warn(
      'names',
      `Speaker names reused from recent tests: ${[...new Set(reused)].join(', ')}.`
    );
}

// The announcer is the one fixed voice; every actor voice must be new for a while, so two tests
// never sound like the same cast. Voices are named by ElevenLabs voice_id in the blueprint.
function checkVoices(next, ledger, out) {
  const recent = new Set(
    ledger
      .slice(-VARIETY_LIMITS.voicesWindow)
      .flatMap((e) => e.sections.flatMap((s) => lower(s.voices)))
  );
  const reused = next.sections.flatMap((s) => lower(s.voices)).filter((v) => recent.has(v));
  if (reused.length)
    out.warn(
      'voices',
      `Voices reused from the previous Listening test: ${[...new Set(reused)].join(', ')}. Occasional reuse is fine; avoid it every time.`
    );
}

function checkAccents(next, ledger, out) {
  const last = ledger.at(-1);
  if (!last || next.skill !== 'listening') return;
  const accents = (e) => e.sections.map((s) => s.accent).join(',');
  if (accents(next) === accents(last))
    out.warn('accents', 'Same accent per part as the previous test; rotate them.');
}

/** Compare a new blueprint with the ledger of earlier tests of the same skill. */
export function checkVariety(blueprint, ledger) {
  const fails = [];
  const warns = [];
  const out = {
    fail: (code, msg) => fails.push({ code, msg }),
    warn: (code, msg) => warns.push({ code, msg }),
  };
  const same = ledger.filter((e) => e.skill === blueprint.skill);
  checkTopics(blueprint, same, out);
  checkLayout(blueprint, same, out);
  if (blueprint.skill === 'listening') {
    checkMaps(blueprint, same, out);
    checkSituations(blueprint, same, out);
    checkNames(blueprint, same, out);
    checkVoices(blueprint, same, out);
    checkAccents(blueprint, same, out);
  }
  return { verdict: fails.length ? 'FAIL' : 'PASS', fails, warns };
}

// ---------- CLI ----------
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const readLedger = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []);

export function recordInLedger(blueprint, path) {
  const ledger = readLedger(path);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify([...ledger, ledgerEntry(blueprint)], null, 2));
}

function main([mode, file, ...rest]) {
  if (!['check', 'record'].includes(mode) || !file) {
    console.error('Usage: variety-check.mjs check|record <blueprint.json> [--ledger path]');
    return 2;
  }
  const ledgerPath = rest[0] === '--ledger' ? rest[1] : resolve(ROOT, '.mock-bank/ledger.json');
  const blueprint = JSON.parse(readFileSync(file, 'utf8'));
  const result = checkVariety(blueprint, readLedger(ledgerPath));
  console.log(`${result.verdict}  variety vs ${readLedger(ledgerPath).length} earlier test(s)`);
  result.fails.forEach((f) => console.log(`  FAIL [${f.code}] ${f.msg}`));
  result.warns.forEach((w) => console.log(`  warn [${w.code}] ${w.msg}`));
  if (mode === 'record' && result.verdict === 'PASS') recordInLedger(blueprint, ledgerPath);
  return result.verdict === 'PASS' ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exit(main(process.argv.slice(2)));
