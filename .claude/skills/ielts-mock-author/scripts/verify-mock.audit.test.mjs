// Regression tests for the 2026-12-02 audit findings.
// node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyMock } from './verify-mock.mjs';
import { build } from './test-fixture.mjs';

const clone = (x) => JSON.parse(JSON.stringify(x));
const codes = (r) => r.fails.map((f) => f.code);
const warnCodes = (r) => r.warns.map((w) => w.code);
const run = (d, skill, blind) => verifyMock(d, { skill, blind });

// Replace one item's evidence sentence (in the passage and the item) and its answer.
function swapEvidence(d, blind, [si, gi, ii], evidence, answer) {
  const s = d.sections[si];
  const it = s.groups[gi].items[ii];
  s.content = s.content.replace(it.explanation.passage_highlight, evidence);
  it.explanation.passage_highlight = evidence;
  if (answer !== undefined) {
    it.answer = answer;
    blind[it.number] = answer;
  }
  return it;
}

const fresh = (skill) => {
  const { draft, blind } = build(skill);
  return { d: clone(draft), blind };
};

// Part 1 Q3 with its fee said in words; `key` is the written answer under test.
function spokenPrice(key) {
  const { d, blind } = fresh('listening');
  const evidence = 'WOMAN: Actually, the fee is twenty-five pounds fifty per term.';
  const it = swapEvidence(d, blind, [0, 0, 2], evidence, key);
  it.spoken_form = 'twenty-five pounds fifty';
  it.text = 'Fee per term: £ [3]';
  return run(d, 'listening', blind);
}

// Replace every planted "Actually, " correction in one part (the fixture's only traps).
function replaceTraps(si, replacement) {
  const { d, blind } = fresh('listening');
  d.sections[si].content = d.sections[si].content.replace(/Actually, /g, replacement);
  return run(d, 'listening', blind);
}

// ---------- Listening answers that are heard, not printed ----------
test('listening: a name spelled letter by letter matches its key', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  swapEvidence(d, blind, [0, 0, 1], "MAN: Actually, it's spelled K-A-R-L.", 'Karl');
  d.sections[0].groups[0].items[1].text = 'Contact name: [2]';
  assert.ok(
    !codes(run(d, 'listening', blind)).includes('schema'),
    JSON.stringify(run(d, 'listening', blind).fails)
  );
});

test('listening: a spoken price matches a numeric key', () => {
  assert.deepEqual(spokenPrice('25.50').fails, []);
});

test('listening: a digit string read aloud matches the key', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const it = swapEvidence(
    d,
    blind,
    [0, 0, 3],
    'MAN: Actually, my number is nine four six, double three, five oh.',
    '9463350'
  );
  it.spoken_form = 'nine four six, double three, five oh';
  it.text = 'Phone: [4]';
  assert.deepEqual(run(d, 'listening', blind).fails, []);
});

test('listening: spelling variants respect ONE WORD ONLY', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const it = swapEvidence(
    d,
    blind,
    [3, 0, 0],
    'The colour of the coating changes quickly, actually.',
    'colour / color'
  );
  d.sections[3].groups[0].instructions = 'Write ONE WORD ONLY for each answer.';
  it.text = 'The coating changes [31].';
  assert.deepEqual(run(d, 'listening', blind).fails, []);
});

test('listening: an answer that is never heard fails', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  d.sections[0].groups[0].items[4].answer = 'museum';
  blind[d.sections[0].groups[0].items[4].number] = 'museum';
  assert.ok(codes(run(d, 'listening', blind)).includes('heard'));
});

test('listening: a spoken_form that does not match the key fails', () => {
  assert.ok(codes(spokenPrice('26.50')).includes('heard'));
});

test('listening: question types the Listening importer rejects fail', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  d.sections[1].groups[1].type = 'matching_headings';
  assert.ok(codes(run(d, 'listening', blind)).includes('schema'));
});

test('listening: matching_features with group.text fails (scores 0 in Listening)', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const g = d.sections[1].groups[1];
  g.text = g.items.map((it) => `[${it.number}]`).join(' ');
  assert.ok(codes(run(d, 'listening', blind)).includes('listening'));
});

test('listening: map items may name the place exactly as heard', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const g = d.sections[1].groups[1];
  g.map_spec = { anchor: 'main entrance', places: [] };
  g.items[0].text = g.items[0].explanation.passage_highlight.replace(/\.$/, '');
  assert.ok(!codes(run(d, 'listening', blind)).includes('paraphrase'));
});

test('listening: Part 2 and Part 4 need at least one trapped answer', () => {
  assert.ok(codes(replaceTraps(3, '')).includes('traps'));
});

test('listening: "no, make it" counts as a self-correction', () => {
  assert.ok(!codes(replaceTraps(0, 'No, make it ')).includes('traps'));
});

test('listening: "B-A-double R-E-double T" counts as a spelled name', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  d.sections[0].content = d.sections[0].content.replace('K-A-R-L', 'B-A-double R-E-double T');
  assert.ok(!codes(run(d, 'listening', blind)).includes('listening'));
});

test('listening: "Note:" inside a monologue is not a speaker', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  d.sections[1].content = `GUIDE: Welcome. ${d.sections[1].content} Note: the first point matters. Second: the café.`;
  assert.ok(!warnCodes(run(d, 'listening', blind)).includes('listening'));
});

test('listening: two answers in the same sentence warn about spacing', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const items = d.sections[3].groups[0].items;
  items[1].explanation.passage_highlight = items[0].explanation.passage_highlight;
  items[1].answer = items[0].answer;
  blind[items[1].number] = items[0].answer;
  assert.ok(warnCodes(run(d, 'listening', blind)).includes('spacing'));
});

// ---------- Choice items ----------
test('choose TWO: the blind solver may give the pair in either order', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const g = d.sections[2].groups[0];
  const [a, b] = g.items;
  g.select_count = 2;
  g.items = [a, b];
  g.options = ['zq1 zq2', 'zq3 zq4', 'zq5 zq6', 'zq7 zq8', 'zq9 zqa'];
  delete a.options;
  delete b.options;
  b.text = a.text;
  a.answer = 'B';
  b.answer = 'E';
  // move remaining items into a new single MCQ group keeps numbering intact
  d.sections[2].groups.splice(1, 0, {
    ...clone(draft.sections[2].groups[0]),
    items: clone(draft.sections[2].groups[0].items.slice(2)),
  });
  const solved = { ...blind, [a.number]: 'E', [b.number]: 'B' };
  assert.ok(!run(d, 'listening', solved).fails.some((f) => f.code === 'blind-solve'));
});

test('choose TWO: needs five options', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const g = d.sections[2].groups[0];
  const [a, b] = g.items;
  g.select_count = 2;
  g.items = [a, b];
  g.options = ['zq1 zq2', 'zq3 zq4', 'zq5 zq6', 'zq7 zq8'];
  delete a.options;
  delete b.options;
  b.text = a.text;
  a.answer = 'B';
  b.answer = 'D';
  blind[a.number] = 'B';
  blind[b.number] = 'D';
  d.sections[2].groups.splice(1, 0, {
    ...clone(draft.sections[2].groups[0]),
    items: clone(draft.sections[2].groups[0].items.slice(2)),
  });
  assert.ok(codes(run(d, 'listening', blind)).includes('distractors'));
});

test('MCQ letters are balanced within MCQs, not pooled with matching letters', () => {
  const { draft, blind } = build('reading');
  // fixture keys every MCQ as B; the warning must name MCQs, not a pooled letter count
  assert.ok(
    run(draft, 'reading', blind).warns.some((w) => w.code === 'letters' && /MCQ/.test(w.msg))
  );
});

test('reading: a distractor grounded only far from the evidence warns', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  const s = d.sections[0];
  const mcq = s.groups[2].items[0];
  const heard = mcq.options[0];
  s.content = s.content.replace(`The ${heard} was considered first.`, '');
  s.content = `The ${heard} was considered first. ${s.content}`;
  assert.ok(warnCodes(run(d, 'reading', blind)).includes('distractors'));
});

// ---------- Completion giveaways ----------
test('giveaway uses word boundaries ("art" is not inside "quarter")', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  const it = swapEvidence(
    d,
    blind,
    [0, 1, 0],
    'Sorrel tokens were swapped for art at dusk.',
    'art'
  );
  it.text = 'In the quarter, tokens were exchanged for [7].';
  assert.ok(!codes(run(d, 'reading', blind)).includes('giveaway'));
});

test('giveaway also scans shared notes/table/flow-chart text', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  const g = d.sections[0].groups[1];
  g.type = 'notes_completion';
  g.text = g.items
    .map((it) => `${it.answer === g.items[0].answer ? g.items[0].answer : ''} [${it.number}]`)
    .join('\n');
  assert.ok(codes(run(d, 'reading', blind)).includes('giveaway'));
});

// ---------- Reading structure from the spec ----------
test('reading: total length must be 2,150–2,750 words', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  d.sections.forEach((s) => (s.content = s.content.split(' ').slice(0, 680).join(' ')));
  d.sections.forEach((s) =>
    s.groups.forEach((g) =>
      g.items.forEach((it) => {
        if (!s.content.includes(it.explanation.passage_highlight))
          s.content += ` ${it.explanation.passage_highlight}`;
      })
    )
  );
  assert.ok(
    run(d, 'reading', blind).fails.some((f) => f.code === 'length' && /total/i.test(f.msg))
  );
});

test('reading: a test without any T/F/NG or Y/N/NG task fails', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  for (const s of d.sections)
    for (const g of s.groups)
      if (g.type === 'true_false_not_given' || g.type === 'yes_no_not_given') {
        g.type = 'matching_features';
        g.options = ['zz1 zz2', 'zz3 zz4', 'zz5 zz6'];
        g.items.forEach((it, i) => (blind[it.number] = it.answer = 'ABC'[i % 3]));
      }
  assert.ok(
    run(d, 'reading', blind).fails.some((f) => f.code === 'variety' && /T\/F\/NG/.test(f.msg))
  );
});

test('reading: matching headings need lettered paragraphs', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  d.sections[1].content = d.sections[1].content.replace(/(^|\n\n)[A-H] /g, '$1');
  assert.ok(codes(run(d, 'reading', blind)).includes('paragraphs'));
});

// ---------- Explanations ----------
test('explanations: why_correct over 45 words fails', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  d.sections[0].groups[0].items[0].explanation.why_correct = 'word '.repeat(50).trim();
  assert.ok(codes(run(d, 'reading', blind)).includes('explanation'));
});

test('explanations: missing trap fails', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  delete d.sections[0].groups[0].items[0].explanation.trap;
  assert.ok(codes(run(d, 'reading', blind)).includes('explanation'));
});

test('explanations: choice items without why_wrong fail', () => {
  const { draft, blind } = build('reading');
  const d = clone(draft);
  delete d.sections[0].groups[2].items[0].explanation.why_wrong;
  assert.ok(codes(run(d, 'reading', blind)).includes('explanation'));
});

// ---------- Keys must be scoreable by production ----------
// Part 1 Q6 keyed with `key`, its evidence saying `evidence`.
function keyedItem(evidence, key) {
  const { d, blind } = fresh('listening');
  const it = swapEvidence(d, blind, [0, 0, 5], evidence, key);
  it.text = 'Answer: [6]';
  return run(d, 'listening', blind);
}

test('a key alternative production scoring cannot accept fails', () => {
  // Symbols stop production splitting "25%/twenty-five percent", so neither form ever scores.
  const r = keyedItem('MAN: Actually, it rose by 25% last year.', '25%/twenty-five percent');
  assert.ok(codes(r).includes('key'));
});

test('a time keyed in both formats is scoreable', () => {
  const r = keyedItem('MAN: Actually, the class starts at 9.30 sharp.', '9.30/9:30');
  assert.ok(!codes(r).includes('key'), JSON.stringify(r.fails));
});

test('a fraction key such as 3/4 is a single answer, not broken alternatives', () => {
  const r = keyedItem('MAN: Actually, about 3/4 of them agreed.', '3/4');
  assert.ok(!codes(r).includes('key'), JSON.stringify(r.fails));
});

// ---------- Hand-off to the admin importer ----------
test('the report carries the fingerprint the verified bundle checks', async () => {
  const { draftFingerprint } =
    await import('../../../../supabase/functions/_shared/verifiedMockBundle.js');
  const { draft, blind } = build('reading');
  assert.equal(run(draft, 'reading', blind).fingerprint, draftFingerprint(draft));
});

test('choose TWO: a correct option copied from the evidence fails paraphrase', () => {
  const { draft, blind } = build('listening');
  const d = clone(draft);
  const g = d.sections[2].groups[0];
  const [a, b] = g.items;
  g.select_count = 2;
  g.items = [a, b];
  g.options = ['zq1 zq2', a.explanation.passage_highlight, 'zq5 zq6', 'zq7 zq8', 'zq9 zqa'];
  delete a.options;
  delete b.options;
  b.text = a.text;
  a.answer = 'B';
  b.answer = 'E';
  blind[a.number] = 'B';
  blind[b.number] = 'E';
  d.sections[2].groups.splice(1, 0, {
    ...clone(draft.sections[2].groups[0]),
    items: clone(draft.sections[2].groups[0].items.slice(2)),
  });
  const r = run(d, 'listening', blind);
  assert.ok(
    r.fails.some((f) => f.code === 'paraphrase' && f.msg.startsWith(`Q${a.number}:`)),
    JSON.stringify(r.fails)
  );
});
