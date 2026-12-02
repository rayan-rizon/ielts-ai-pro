// node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyMock } from './verify-mock.mjs';
import { build } from './test-fixture.mjs';

const clone = (x) => JSON.parse(JSON.stringify(x));
const codes = (r) => r.fails.map((f) => f.code);

test('a well-formed reading test passes the gate', () => {
  const { draft, blind } = build('reading');
  const r = verifyMock(draft, { skill: 'reading', blind });
  assert.deepEqual(r.fails, []);
  assert.equal(r.verdict, 'PASS');
});

test('publishing without a blind solve fails', () => {
  const { draft } = build('reading');
  assert.ok(codes(verifyMock(draft, { skill: 'reading' })).includes('blind-solve'));
});

test('a blind-solver disagreement blocks the item', () => {
  const { draft, blind } = build('reading');
  const r = verifyMock(draft, { skill: 'reading', blind: { ...blind, 3: 'TRUE' } });
  assert.ok(r.fails.some((f) => f.code === 'blind-solve' && f.msg.startsWith('Q3')));
});

test('T/F/NG evidence out of passage order fails', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  const items = d.sections[0].groups[0].items;
  [items[0].explanation.passage_highlight, items[1].explanation.passage_highlight] = [
    items[1].explanation.passage_highlight,
    items[0].explanation.passage_highlight,
  ];
  assert.ok(codes(verifyMock(d, { skill: 'reading', blind })).includes('order'));
});

test('a T/F/NG group missing a label fails', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  d.sections[0].groups[0].items.forEach((it) => it.answer === 'NOT GIVEN' && (it.answer = 'TRUE'));
  const b = { ...blind };
  d.sections[0].groups[0].items.forEach((it) => (b[it.number] = it.answer));
  assert.ok(codes(verifyMock(d, { skill: 'reading', blind: b })).includes('balance'));
});

test('a question that copies its evidence wording fails as a giveaway paraphrase', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  const it = d.sections[0].groups[0].items[0];
  it.text = it.explanation.passage_highlight;
  assert.ok(codes(verifyMock(d, { skill: 'reading', blind })).includes('paraphrase'));
});

test('heading lists need two spare headings', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  d.sections[1].groups[0].options = d.sections[1].groups[0].options.slice(0, 6);
  d.sections[1].groups[0].items.forEach((it, i) => (it.answer = ['i', 'ii', 'iii', 'iv', 'v'][i]));
  const b = { ...blind };
  d.sections[1].groups[0].items.forEach((it) => (b[it.number] = it.answer));
  assert.ok(codes(verifyMock(d, { skill: 'reading', blind: b })).includes('distractors'));
});

test('passages above the official 950-word maximum fail', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  d.sections[2].content += ' filler'.repeat(400);
  assert.ok(codes(verifyMock(d, { skill: 'reading', blind })).includes('length'));
});

test('copying a 10-word run from a research note fails originality', () => {
  const { draft, blind } = build('reading');
  const run = draft.sections[0].content.split(' ').slice(5, 20).join(' ');
  const r = verifyMock(draft, {
    skill: 'reading',
    blind,
    sources: [{ name: 'note.md', text: `x ${run} y` }],
  });
  assert.ok(codes(r).includes('originality'));
});

test('a well-formed listening test passes the gate', () => {
  const { draft, blind } = build('listening');
  const r = verifyMock(draft, { skill: 'listening', blind });
  assert.deepEqual(r.fails, []);
});

test('listening Part 1 without a spelled name or traps fails', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  d.sections[0].content = d.sections[0].content
    .replace(/K-A-R-L/, 'Karl')
    .replace(/Actually, /g, '');
  d.sections[0].groups[0].items.forEach(
    (it) =>
      (it.explanation.passage_highlight = it.explanation.passage_highlight.replace(
        /^Actually, /,
        ''
      ))
  );
  const c = codes(verifyMock(d, { skill: 'listening', blind }));
  assert.ok(c.includes('listening'));
  assert.ok(c.includes('traps'));
});

test('a listening MCQ whose wrong options are never heard fails', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  d.sections[1].groups[0].items[0].options = ['zzqa zzqb', 'zzqc zzqd', 'zzqe zzqf'];
  assert.ok(codes(verifyMock(d, { skill: 'listening', blind })).includes('distractors'));
});
