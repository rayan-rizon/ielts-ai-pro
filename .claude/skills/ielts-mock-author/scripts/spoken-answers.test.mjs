// node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerHeard, spelledWords, spokenDigits } from './spoken-answers.mjs';

test('spoken numbers become the digits a listener writes', () => {
  const cases = {
    'twenty-five pounds fifty': '2550',
    'three hundred and twenty': '320',
    'nine four six, double three, five oh': '9463350',
    'two thousand and five': '2005',
    'the fifteenth of March': '15',
    'triple seven': '777',
  };
  for (const [spoken, digits] of Object.entries(cases)) assert.equal(spokenDigits(spoken), digits, spoken);
});

test('spelled names expand "double" letters', () => {
  assert.deepEqual(spelledWords('It is B-A-double R-E-double T.'), ['BARRETT']);
  assert.deepEqual(spelledWords('K-A-R-L, yes.'), ['KARL']);
  assert.deepEqual(spelledWords('A big cat sat.'), []);
});

test('a dated key needs its month spoken too', () => {
  assert.ok(answerHeard(['15 March'], 'on the fifteenth of March', 'fifteenth of March'));
  assert.ok(!answerHeard(['15 May'], 'on the fifteenth of March', 'fifteenth of March'));
});
