// node --test ".claude/skills/ielts-mock-author/scripts/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkVariety, ledgerEntry } from './variety-check.mjs';

const reading = (overrides = {}) => ({
  skill: 'reading',
  title: 'Test',
  sections: [
    {
      topic: 'deep-sea mining and seabed ecosystems',
      types: ['true_false_not_given', 'sentence_completion'],
    },
    {
      topic: 'history of the bicycle in Dutch cities',
      types: ['matching_headings', 'matching_features'],
    },
    {
      topic: 'how sleep shapes memory in adolescents',
      types: ['yes_no_not_given', 'multiple_choice', 'summary_completion'],
    },
  ],
  ...overrides,
});

const listening = (map, overrides = {}) => ({
  skill: 'listening',
  title: 'Test',
  sections: [
    {
      topic: 'booking a kayak tour',
      category: 'booking',
      types: ['notes_completion'],
      accent: 'british',
      names: ['Karl Brenner'],
    },
    {
      topic: 'community garden open day',
      category: 'tour',
      types: ['map_labeling', 'multiple_choice'],
      accent: 'australian',
      map,
    },
    {
      topic: 'planning a group survey on commuting',
      category: 'assignment',
      types: ['multiple_choice', 'matching_features'],
      accent: 'british',
      names: ['Maya', 'Tom'],
    },
    {
      topic: 'lecture on coral reef recovery',
      category: 'science',
      types: ['notes_completion'],
      accent: 'north_american',
    },
  ],
  ...overrides,
});
const MAP = {
  kind: 'outdoor',
  anchor: 'main gate',
  places: ['greenhouse', 'pond', 'tool shed', 'cafe', 'compost area'],
};
const codes = (r) => r.fails.map((f) => f.code);
// A different test (new topics and situations) whose Part 2 uses `map`.
const otherListening = (map) =>
  listening(map, {
    sections: listening(map).sections.map((s, i) => ({
      ...s,
      topic: `new topic ${i}`,
      category: ['rental', 'induction', 'feedback', 'history'][i],
    })),
  });

test('an empty ledger accepts any test', () => {
  assert.deepEqual(checkVariety(reading(), []).fails, []);
});

test('a repeated passage topic fails', () => {
  const ledger = [ledgerEntry(reading())];
  const next = reading();
  next.sections[0] = { ...next.sections[0], topic: 'Deep-sea mining and its seabed ecosystems' };
  next.sections[1] = {
    topic: 'ancient Roman glassmaking',
    types: ['matching_headings', 'sentence_completion'],
  };
  next.sections[2] = {
    topic: 'urban heat islands',
    types: ['yes_no_not_given', 'multiple_choice'],
  };
  assert.ok(codes(checkVariety(next, ledger)).includes('topic'));
});

test('a fresh topic set with a different type mix passes', () => {
  const ledger = [ledgerEntry(reading())];
  const next = reading({
    sections: [
      { topic: 'ancient Roman glassmaking', types: ['multiple_choice', 'summary_completion'] },
      { topic: 'urban heat islands', types: ['matching_information', 'true_false_not_given'] },
      {
        topic: 'why some languages have no word for blue',
        types: ['matching_features', 'yes_no_not_given'],
      },
    ],
  });
  assert.deepEqual(checkVariety(next, ledger).fails, []);
});

test('reusing the exact question-type layout of a previous test fails', () => {
  const ledger = [ledgerEntry(reading())];
  const next = reading({
    sections: reading().sections.map((s, i) => ({
      ...s,
      topic: ['glass', 'heat islands', 'colour words'][i],
    })),
  });
  assert.ok(codes(checkVariety(next, ledger)).includes('layout'));
});

test('a map that repeats a previous layout fails', () => {
  const ledger = [ledgerEntry(listening(MAP))];
  const repeat = {
    kind: 'outdoor',
    anchor: 'main gate',
    places: ['greenhouse', 'pond', 'tool shed', 'library', 'car park'],
  };
  assert.ok(codes(checkVariety(otherListening(repeat), ledger)).includes('map'));
});

test('a map with a different kind of place passes', () => {
  const ledger = [ledgerEntry(listening(MAP))];
  const fresh = {
    kind: 'indoor',
    anchor: 'reception desk',
    places: ['lecture hall', 'lockers', 'first-aid room', 'lift', 'staff kitchen'],
  };
  assert.ok(!codes(checkVariety(otherListening(fresh), ledger)).includes('map'));
});

test('the same Listening situation for a part in the last three tests fails', () => {
  const ledger = [ledgerEntry(listening(MAP))];
  const next = listening(
    {
      kind: 'indoor',
      anchor: 'reception desk',
      places: ['lecture hall', 'lockers', 'lift', 'canteen'],
    },
    { sections: listening(MAP).sections.map((s, i) => ({ ...s, topic: `new topic ${i}` })) }
  );
  assert.ok(codes(checkVariety(next, ledger)).includes('situation'));
});

test('reusing a speaker name warns', () => {
  const ledger = [ledgerEntry(listening(MAP))];
  const next = listening(
    {
      kind: 'indoor',
      anchor: 'reception desk',
      places: ['lecture hall', 'lockers', 'lift', 'canteen'],
    },
    {
      sections: listening(MAP).sections.map((s, i) => ({
        ...s,
        topic: `new topic ${i}`,
        category: ['rental', 'induction', 'feedback', 'history'][i],
      })),
    }
  );
  assert.ok(checkVariety(next, ledger).warns.some((w) => w.code === 'names'));
});

test('reusing an actor voice from a recent Listening test warns', () => {
  const withVoices = (voices, topicTag, categories) => ({
    skill: 'listening',
    title: 'T',
    sections: voices.map((v, i) => ({
      topic: `${topicTag} topic ${i}`,
      category: categories[i],
      types: [['notes_completion'], ['multiple_choice'], ['matching_features'], ['table_completion']][i],
      voices: [v],
    })),
  });
  const ledger = [ledgerEntry(withVoices(['voiceA', 'voiceB', 'voiceC', 'voiceD'], 'alpha', ['booking', 'tour', 'assignment-planning', 'science']))];
  const reused = withVoices(['voiceA', 'voiceX', 'voiceY', 'voiceZ'], 'omega', ['rental', 'induction', 'seminar-discussion', 'history']);
  assert.ok(checkVariety(reused, ledger).warns.some((w) => w.code === 'voices'));
  const fresh = withVoices(['v1', 'v2', 'v3', 'v4'], 'omega', ['rental', 'induction', 'seminar-discussion', 'history']);
  assert.ok(!checkVariety(fresh, ledger).warns.some((w) => w.code === 'voices'));
});

test('Writing and Speaking tests are checked by topic only', () => {
  const writing = (t1, t2) => ({ skill: 'writing', title: 'W', sections: [{ topic: t1 }, { topic: t2 }] });
  const ledger = [ledgerEntry(writing('households by main heating source over three decades', 'working from home versus the office'))];
  assert.ok(checkVariety(writing('urban population growth in five cities', 'university tuition fees and access'), ledger).verdict === 'PASS');
  assert.ok(checkVariety(writing('households by main heating source over three decades', 'a new second topic'), ledger).verdict === 'FAIL');
});
