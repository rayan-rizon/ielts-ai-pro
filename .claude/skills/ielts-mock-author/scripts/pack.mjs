#!/usr/bin/env node
// Hand-off formats for a draft.
//
//   node pack.mjs blind <draft.json> <out.md>   passages + questions only, for an independent solver
//
// Importing into the admin is done with a verified bundle (see bundle.mjs), never by pasting text
// into the AI importer: that re-runs an LLM and discards the verified explanations.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROMAN = [
  'i',
  'ii',
  'iii',
  'iv',
  'v',
  'vi',
  'vii',
  'viii',
  'ix',
  'x',
  'xi',
  'xii',
  'xiii',
  'xiv',
  'xv',
];
const LABEL = (style, i) => (style === 'ROMAN' ? ROMAN[i] : String.fromCharCode(65 + i));

// Shared structure (word box, summary, table, flow-chart) printed once for the group.
function groupStructure(g) {
  const lines = [];
  if (g.title) lines.push(g.title);
  (g.options || []).forEach((o, i) => lines.push(`${LABEL(g.style, i)}  ${o}`));
  if (g.text) lines.push(g.text);
  if (g.headers) lines.push(g.headers.join(' | '), ...g.rows.map((r) => r.join(' | ')));
  if (g.steps) lines.push(...g.steps.map((step, i) => `${i ? '↓ ' : ''}${step}`));
  return lines;
}

const numberRange = (items) => {
  const first = items[0].number;
  const last = items.at(-1).number;
  return last === first ? `${first}` : `${first}–${last}`;
};

const blanksInStructure = (g) => Boolean(g.text || g.headers || g.steps);
const isMultiSelect = (g) => (g.select_count || 1) > 1;

function itemLines(g) {
  if (blanksInStructure(g)) return []; // blanks already shown in the structure
  // Choose TWO/THREE: one shared question, scored under several numbers.
  if (isMultiSelect(g)) return [`${numberRange(g.items)}  ${g.items[0].text}`];
  return g.items.flatMap((it) => [
    `${it.number}  ${it.text}`,
    ...(it.options || []).map((o, i) => `    ${LABEL('ABC', i)}  ${o}`),
  ]);
}

// Instructions usually open with their own "Questions 1–5" line; print the range only once.
const rangeHeader = (g) =>
  /^\s*Questions\s/i.test(g.instructions || '') ? [] : [`Questions ${numberRange(g.items)}`];

const groupLines = (g) => [
  '',
  ...rangeHeader(g),
  g.instructions,
  ...groupStructure(g),
  ...itemLines(g),
];
const unitName = (d) => (d.sections.length === 4 ? 'Part' : 'Passage');

export function questionsText(draft) {
  return draft.sections
    .flatMap((s, si) => [
      `=== ${unitName(draft)} ${si + 1}: ${s.title} ===`,
      ...s.groups.flatMap(groupLines),
      '',
    ])
    .join('\n');
}

export function passagesText(draft) {
  return draft.sections
    .map((s, i) => `=== ${unitName(draft)} ${i + 1} ===\n${s.title}\n\n${s.content}`)
    .join('\n\n');
}

export function blindPack(draft) {
  return [
    '# Solve this test',
    '',
    'Answer every question from the text only. Return JSON {"1":"TRUE","2":"B",...}.',
    'Write completion answers exactly as they appear in the text and within the word limit.',
    'If two answers seem possible, return both joined with " | " so the ambiguity is visible.',
    '',
    passagesText(draft),
    '',
    '# Questions',
    '',
    questionsText(draft),
  ].join('\n');
}

function main([mode, file, out]) {
  if (mode !== 'blind' || !file || !out) {
    console.error('Usage: pack.mjs blind <draft.json> <out.md>');
    return 2;
  }
  writeFileSync(out, blindPack(JSON.parse(readFileSync(file, 'utf8'))));
  console.log(`wrote ${out}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exit(main(process.argv.slice(2)));
