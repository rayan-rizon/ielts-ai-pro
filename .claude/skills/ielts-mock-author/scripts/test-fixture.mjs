// Test-only: builds synthetic 40-question drafts that pass the gate, with full control over word
// overlap. Deterministic unique pseudo-words mean no two sentences share content words by accident.
function makeWords() {
  const syl = ['ka', 'lo', 'mi', 're', 'to', 've', 'da', 'pi', 'su', 'go', 'ne', 'ti'];
  let c = 40;
  return () => {
    let n = c++;
    let s = '';
    do {
      s += syl[n % 12];
      n = Math.floor(n / 12);
    } while (n > 0);
    return `${s}n`;
  };
}

const CHOICE = new Set(['multiple_choice', 'matching_features', 'matching_headings']);
const COMPLETION_RULE = 'Write ONE WORD ONLY for each answer.';
const BOOLEAN_LABELS = {
  true_false_not_given: ['TRUE', 'FALSE', 'NOT GIVEN'],
  yes_no_not_given: ['YES', 'NO', 'NOT GIVEN'],
};
const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];

const PLANS = {
  listening: (opts) => [
    [['sentence_completion', 10]],
    [
      ['multiple_choice', 5],
      ['matching_features', 5, { options: opts(5) }],
    ],
    [
      ['multiple_choice', 6],
      ['matching_features', 4, { options: opts(5) }],
    ],
    [['sentence_completion', 10]],
  ],
  reading: (opts) => [
    [
      ['true_false_not_given', 6],
      ['sentence_completion', 4],
      ['multiple_choice', 3],
    ],
    [
      ['matching_headings', 5, { options: opts(7) }],
      ['matching_features', 8, { options: opts(4) }],
    ],
    [
      ['yes_no_not_given', 6],
      ['multiple_choice', 4],
      ['sentence_completion', 4],
    ],
  ],
};

function explanation(highlight, type, answer) {
  return {
    why_correct: 'The highlighted sentence states this detail in different words.',
    passage_highlight: highlight,
    synonym_map: [{ question_keyword: 'q', passage_keyword: 'p', connection: 'paraphrase' }],
    trap: 'A nearby detail sounds similar but answers a different question.',
    ...(CHOICE.has(type)
      ? { why_wrong: { [answer === 'A' ? 'C' : 'A']: 'That option is a nearby detail.' } }
      : {}),
  };
}

// One builder per question type: returns the item's answer, stem, evidence and any extra speech.
function itemBuilders(w) {
  const { pw, sentence, listening } = w;
  const boolean = (type) => (i) => ({
    answer: BOOLEAN_LABELS[type][i % 3],
    evidence: sentence(10),
    text: sentence(6),
  });
  const matching = (labels) => (i) => ({
    answer: labels[i % labels.length],
    evidence: sentence(10),
    text: sentence(5),
  });
  return {
    true_false_not_given: boolean('true_false_not_given'),
    yes_no_not_given: boolean('yes_no_not_given'),
    matching_headings: matching(ROMAN),
    matching_features: matching(['A', 'B', 'C', 'D']),
    sentence_completion: (i, number) => {
      const answer = pw();
      return {
        answer,
        evidence: `${sentence(8).slice(0, -1)} ${answer} ${pw()}.`,
        text: `${pw()} ${pw()} ${pw()} [${number}].`,
      };
    },
    // The first option is said near the evidence, so a wrong option is heard / grounded.
    multiple_choice: () => {
      const heard = [pw(), pw()].join(' ');
      const others = Array.from({ length: listening ? 2 : 3 }, () => `${pw()} ${pw()}`);
      return {
        answer: 'B',
        evidence: sentence(10),
        text: `${sentence(6).slice(0, -1)}?`,
        options: [heard, ...others],
        lead: `The ${heard} was considered first.`,
      };
    },
  };
}

function newGroup(w, type, extra) {
  const instructions =
    extra.instructions ||
    (type === 'sentence_completion' ? COMPLETION_RULE : 'Answer the questions.');
  const group = { type, instructions, items: [] };
  if (extra.options) group.options = extra.options(w.pw);
  if (type === 'matching_headings') group.style = 'ROMAN';
  return group;
}

// Listening Parts 1 and 3 are dialogues; their turns alternate between two labelled speakers.
const DIALOGUE_PARTS = new Set([0, 2]);
const isDialogue = (w, si) => w.listening && DIALOGUE_PARTS.has(si);
const speaker = (w, si, k) => {
  if (!isDialogue(w, si)) return '';
  return k % 2 ? 'MAN: ' : 'WOMAN: ';
};

// Parts 1 and 3 trap every answer; Parts 2 and 4 trap their first one.
const trapPrefix = (w, si, k) => {
  const trapped = w.listening && (si === 0 || si === 2 || k === 0);
  return trapped ? `${speaker(w, si, k + 1)}Actually, ` : '';
};

function addItem(w, ctx, group, i) {
  const { si, parts } = ctx;
  const built = w.builders[group.type](i, w.next);
  parts.push(w.sentence(12, speaker(w, si, ctx.k)));
  if (built.lead) parts.push(built.lead);
  parts.push(trapPrefix(w, si, ctx.k) + built.evidence);
  group.items.push({
    number: w.next++,
    text: built.text,
    answer: built.answer,
    ...(built.options ? { options: built.options } : {}),
    explanation: explanation(built.evidence, group.type, built.answer),
  });
  ctx.k++;
}

// Paragraph-matching tasks need lettered paragraphs: label six chunks A–F.
function layout(parts, lettered) {
  if (!lettered) return parts.join(' ');
  const chunk = Math.ceil(parts.length / 6);
  return 'ABCDEF'
    .split('')
    .map((l, i) => `${l} ${parts.slice(i * chunk, (i + 1) * chunk).join(' ')}`)
    .join('\n\n');
}

function section(w, si, plan) {
  const ctx = { si, k: 0, parts: [] };
  if (w.listening && si === 0)
    ctx.parts.push(
      'WOMAN: Could you spell that? MAN: Yes, it is K-A-R-L. The number is double four seven.'
    );
  const groups = plan.map(([type, count, extra = {}]) => {
    const group = newGroup(w, type, extra);
    for (let i = 0; i < count; i++) addItem(w, ctx, group, i);
    return group;
  });
  let content = layout(
    ctx.parts,
    plan.some(([type]) => type === 'matching_headings')
  );
  const target = w.listening ? 600 : 800;
  while (content.split(/\s+/).length < target) content += ` ${w.sentence(14, speaker(w, si, 0))}`;
  return { title: `Section ${si + 1}`, content, groups };
}

export function build(skill) {
  const pw = makeWords();
  const sentence = (n = 12, prefix = '') => {
    const ws = Array.from({ length: n }, pw);
    return `${prefix}${ws[0][0].toUpperCase()}${ws.join(' ').slice(1)}.`;
  };
  const w = { pw, sentence, listening: skill === 'listening', next: 1 };
  w.builders = itemBuilders(w);
  const opts = (n) => (words) => Array.from({ length: n }, () => `${words()} ${words()}`);
  const draft = {
    version: 1,
    title: 'Fixture',
    issues: [],
    sections: PLANS[skill](opts).map((plan, si) => section(w, si, plan)),
  };
  const blind = {};
  draft.sections.forEach((s) =>
    s.groups.forEach((g) => g.items.forEach((it) => (blind[it.number] = it.answer)))
  );
  return { draft, blind };
}
