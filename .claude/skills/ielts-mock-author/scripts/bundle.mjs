#!/usr/bin/env node
// Package a draft that passed every gate for the admin "Import verified test" button.
//
//   node bundle.mjs <draft.json> <report.json> <review.json> <out.json> --blueprint <blueprint.json>
//        [--audio url1,url2,url3,url4] [--ledger .mock-bank/ledger.json]
//
// Refuses unless report.json is a PASS for this exact draft with a 40/40 blind solve,
// review.json is an approval with every checklist item ticked, and the blueprint differs from
// every earlier test in the variety ledger. A bundled test is then recorded in the ledger.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkVariety, recordInLedger } from './variety-check.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const { makeVerifiedBundle } = await import(
  join(ROOT, 'supabase/functions/_shared/verifiedMockBundle.js')
);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const readLedger = (path) => {
  try {
    return readJson(path);
  } catch {
    return [];
  }
};
const FLAGS = new Set(['--audio', '--blueprint', '--ledger']);
const USAGE =
  'Usage: bundle.mjs <draft.json> <report.json> <review.json> <out.json> --blueprint <blueprint.json> [--audio urls] [--ledger path]';

function parseArgs(args) {
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const positional = args.filter((a, i) => !FLAGS.has(a) && !FLAGS.has(args[i - 1]));
  return {
    positional,
    blueprint: opt('--blueprint'),
    audio: opt('--audio') ? opt('--audio').split(',') : [],
    ledger: opt('--ledger') || resolve(ROOT, '.mock-bank/ledger.json'),
  };
}

// Variety comes first: a repeated test is refused before anything is written.
function assertVaried(blueprint, ledgerPath) {
  const variety = checkVariety(blueprint, readLedger(ledgerPath));
  variety.warns.forEach((w) => console.log(`  warn [${w.code}] ${w.msg}`));
  if (variety.verdict === 'PASS') return;
  variety.fails.forEach((f) => console.log(`  FAIL [${f.code}] ${f.msg}`));
  throw new Error('This test repeats an earlier one (see variety failures above).');
}

function main(args) {
  const { positional, blueprint, audio, ledger } = parseArgs(args);
  const [draftPath, reportPath, reviewPath, out] = positional;
  if (!out || !blueprint) {
    console.error(USAGE);
    return 2;
  }
  try {
    const plan = readJson(blueprint);
    assertVaried(plan, ledger);
    const report = readJson(reportPath);
    const bundle = makeVerifiedBundle({
      draft: readJson(draftPath),
      report,
      review: readJson(reviewPath),
      skill: report.skill,
      audioUrls: audio,
    });
    writeFileSync(out, JSON.stringify(bundle, null, 2));
    recordInLedger(plan, ledger);
    console.log(
      `wrote ${out} (${bundle.skill}, fingerprint ${bundle.fingerprint}); recorded in ${ledger}`
    );
    return 0;
  } catch (error) {
    console.error(`NOT BUNDLED: ${error.message}`);
    return 1;
  }
}

process.exit(main(process.argv.slice(2)));
