// node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questionsText } from './pack.mjs';

const draftWith = (group) => ({
  version: 1,
  title: 't',
  sections: [{ title: 'P', content: 'x', groups: [group] }],
});
const item = (number, text, extra = {}) => ({ number, text, answer: 'A', ...extra });

test('heading lists label all fifteen Roman numerals', () => {
  const options = Array.from({ length: 15 }, (_, i) => `Heading ${i + 1}`);
  const out = questionsText(
    draftWith({
      type: 'matching_headings',
      style: 'ROMAN',
      instructions: 'Choose',
      options,
      items: [item(1, 'Paragraph A')],
    })
  );
  assert.ok(!out.includes('undefined'));
  assert.match(out, /^xv {2}Heading 15$/m);
});

test('a choose-TWO stem is printed once with both numbers', () => {
  const out = questionsText(
    draftWith({
      type: 'multiple_choice',
      select_count: 2,
      instructions: 'Choose TWO letters, A–E.',
      options: ['a', 'b', 'c', 'd', 'e'],
      items: [
        item(21, 'Which TWO benefits are mentioned?'),
        item(22, 'Which TWO benefits are mentioned?'),
      ],
    })
  );
  assert.equal(out.match(/Which TWO benefits/g).length, 1);
  assert.match(out, /21–22 {2}Which TWO benefits are mentioned\?/);
});

test('a group whose instructions already name the range prints the range once', () => {
  const out = questionsText(
    draftWith({
      type: 'multiple_choice',
      instructions: 'Questions 1–2\n\nChoose the correct letter, A, B, C or D.',
      items: [
        item(1, 'First?', { options: ['a', 'b', 'c', 'd'] }),
        item(2, 'Second?', { options: ['a', 'b', 'c', 'd'] }),
      ],
    })
  );
  assert.equal(out.match(/Questions 1–2/g).length, 1);
});
