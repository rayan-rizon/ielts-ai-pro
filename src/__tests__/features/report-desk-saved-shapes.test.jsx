import React from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SpeakingReport from '@/features/testing/speaking/components/SpeakingReport';
import { REPORT_STRINGS } from '@/features/testing/writing/report/reportStrings';

/*
 * Reports saved since July 2026 differ in which fields they have. Each one here is a report
 * with a single field gone, null or empty, as found in saved tests, and must still open.
 * All learner text is made up.
 */

const learner = vi.hoisted(() => ({ language: 'en', target: 7 }));

vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    userProfile: {
      id: 'u1',
      target_band_score: learner.target,
      settings: { report_language: learner.language },
    },
  }),
}));
vi.mock('@/features/testing/writing/report/reportLanguagePreference', () => ({
  readSavedReportLanguage: async () => learner.language,
  saveReportLanguage: async () => ({}),
}));
vi.mock('@/features/testing/writing/report/reportAssistClient', () => ({
  requestReportAssist: async () => ({ paragraphs: [], notesTranslated: false }),
}));
vi.mock('@/utils/api', async (original) => ({
  ...(await original()),
  callEdgeFunction: async () => ({ data: {} }),
}));
vi.mock('@/features/testing/writing/report/useTranslatedReport', async (original) => ({
  ...(await original()),
  useTranslatedReport: ({ feedback }) => ({ status: 'ready', shown: feedback, retry: () => {} }),
  useAssignEnglishReport: () => {},
}));
vi.mock('@/features/testing/speaking/hooks/useSpeakingReportLanguage', () => ({
  SPEAKING_TRANSLATION_ENABLED: true,
  useSpeakingReportLanguage: ({ report }) => ({
    shown: report,
    shownLanguage: learner.language,
    language: learner.language,
    status: 'ready',
    restoring: false,
    change: () => {},
    retry: () => {},
  }),
}));
vi.mock('@/features/testing/speaking/components/report/SpeakingLanguageControl', () => ({
  SpeakingLanguageControl: () => null,
  SpeakingTranslationNotice: () => null,
}));

const { FeedbackPanel } =
  await import('@/features/testing/writing/components/WritingTest/components/FeedbackPanel');
const { useWritingTestStore } =
  await import('@/features/testing/writing/store/useWritingTestStore');

const speaking = () => ({
  finalEvaluation: {
    overallBand: 5.5,
    fluency: 5.5,
    lexical: 6,
    grammar: 5,
    pronunciation: 5.5,
    scoreBasis: 'audio',
    assessmentStatus: 'complete',
    generatedAt: '2026-08-10T12:00:00Z',
    provisionalOverallBand: 5.5,
    pronunciationEvidence: { partCount: 1, sampleCount: 1 },
    feedback: 'You answered every question.',
    targetBandTips: 'Give one reason and one example.',
    criterionNotes: {
      fluency: 'Steady.',
      lexical: 'Simple.',
      grammar: 'Mixed.',
      pronunciation: '',
    },
    strengths: ['You stayed on topic.'],
    improvements: [{ area: 'Grammar', tip: 'Check the verb.' }, 'Say more.'],
    nonAnswers: [{ part: 1, classification: 'repeat_request', transcript: 'Sorry?' }],
    partScores: {
      part1: { band: 5.5, keyObservation: 'Direct.' },
      part2: { band: null, keyObservation: 'Short.' },
      part3: { band: 5, keyObservation: 'Clear.' },
    },
  },
  allPartsConversation: {
    1: [
      { speaker: 'ai', text: 'Where do you live?' },
      { speaker: 'user', text: 'I lives in a big city.', durationMs: 4000, turnId: 't1' },
    ],
    2: [
      { speaker: 'ai', text: 'Describe a walk.' },
      { speaker: 'user', text: 'I went to a very good park with my friend. It was very good.' },
    ],
    3: [
      { speaker: 'ai', text: 'Why do people walk?' },
      { speaker: 'user', text: 'Because they wants fresh air.', durationMs: 0 },
    ],
  },
  allPartsPronunciation: {
    1: [
      {
        durationMs: 9000,
        locale: 'en-US',
        overallClarity: 'clear',
        fluencyNotes: 'Even.',
        problematicSounds: [],
        pronunciationScore: 71,
        providerScores: { prosody: 60, accuracy: 70, fluency: 80 },
        wordLevelFeedback: [{ word: 'city', issue: 'Unclear', severity: 'high' }],
      },
    ],
  },
  detailedFeedback: {
    marking: 'v2',
    answerFeedbackFormat: 2,
    questions: [
      {
        part: 1,
        question: 'Where do you live?',
        candidateAnswer: 'I lives in a big city.',
        feedback: 'Good start.',
        focus: 'grammar',
        issue: 'Verb form.',
        why: 'One person takes "live".',
        sampleBand: 7,
        suggestedAnswer: 'I live in a big city by the sea.',
        topicDrift: 'none',
        betterWords: [{ original: 'big', better: 'sprawling', reason: 'More exact.' }],
        grammaticalErrors: [{ incorrect: 'I lives', correct: 'I live', explanation: 'Verb.' }],
      },
    ],
  },
});

const essay = [
  'Some people believe university should be free for every student.',
  'Firstly, free education give more people the chance to study at a good university.',
  'Secondly, a country need workers with skills, so everyone gains from this over time.',
  'In conclusion I believe university should be free because it helps everyone.',
]
  .map((text) => `<p>${text}</p>`)
  .join('');

const writing = () => ({
  overallBand: 6,
  taskType: 'Task 2',
  taskPrompt: 'Should university be free?',
  wordCount: 268,
  sourceFingerprint: 'one',
  originalSource: essay,
  generatedAt: '2026-08-10T12:00:00Z',
  evaluationVersion: 'v5',
  isBelowMinimumWordCount: true,
  imageUrl: null,
  summary: 'Your position is clear.',
  taskAnalysis: null,
  criteriaScores: {
    TaskResponse: 6,
    CoherenceAndCohesion: 6.5,
    LexicalResource: 6,
    GrammaticalRangeAndAccuracy: 5.5,
  },
  scoreAgreement: { confidence: 'high', escalated: false, maxSpread: 0.5, sampleCount: 2 },
  annotations: [
    {
      originalText: 'give more',
      replacementText: 'gives more',
      type: 'grammar',
      severity: 'error',
      suggestion: '',
      explanation: 'One idea takes "gives".',
    },
    {
      originalText: 'need workers',
      replacementText: '',
      type: 'clarity',
      severity: 'warning',
      suggestion: null,
      explanation: 'Say which workers.',
    },
  ],
  corrections: [{ original: 'give more', correction: 'gives more', explanation: 'Verb.' }],
  vocabularyEnhancements: [{ original: 'good', alternatives: ['strong'], context: 'a good one' }],
  priorities: [
    { criterion: 'GrammaticalRangeAndAccuracy', action: 'Check verbs.', issue: 'Verb forms.' },
  ],
  strengths: ['You give your view early.'],
  weaknesses: ['Few examples.'],
  suggestions: ['Add an example.'],
});

/** Every place in a saved report, such as `finalEvaluation.partScores.part1`. */
const placesIn = (value, path = []) =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => [
        [...path, key],
        ...placesIn(child, [...path, key]),
      ])
    : [];

const emptyLike = (value) => {
  if (Array.isArray(value)) return [];
  return typeof value === 'string' ? '' : null;
};

const DAMAGE = {
  gone: (parent, key) => delete parent[key],
  null: (parent, key) => {
    parent[key] = null;
  },
  empty: (parent, key) => {
    parent[key] = emptyLike(parent[key]);
  },
};

function damaged(make, path, how) {
  const report = make();
  const parent = path.slice(0, -1).reduce((node, key) => node[key], report);
  DAMAGE[how](parent, path.at(-1));
  return report;
}

const widths = { phone: 350, desktop: 1100 };

const reportIs = (width) => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  const measured = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function measure() {
    return this.classList.contains('rdesk') ? { width } : measured.call(this);
  });
};

const showSpeaking = (props) => (
  <SpeakingReport isEvaluating={false} testTitle="Speaking Test" sessionId="s1" {...props} />
);

const taskOne = () => ({
  ...writing(),
  taskType: 'Task 1',
  sourceFingerprint: 'two',
  criteriaScores: { ...writing().criteriaScores, TaskAchievement: 6 },
});

const showWriting = (feedback, other = null) => {
  useWritingTestStore.setState({
    feedbacks: { 'Task 1': other, 'Task 2': feedback },
    compositeTasks: other ? { 'Task 1': { prompt: 'a' }, 'Task 2': { prompt: 'b' } } : {},
    currentFeedback: feedback,
    activeType: 'Task 2',
    task: { prompt: 'p' },
  });
  return <FeedbackPanel feedback={feedback} reportSessionId="s1" />;
};

/** What went wrong while a report was open, or an empty list. */
async function problemsOf(report) {
  const logged = [];
  vi.spyOn(console, 'error').mockImplementation((...args) => logged.push(args.join(' ')));
  try {
    const { container } = render(<MemoryRouter>{report}</MemoryRouter>);
    await act(async () => {});
    if (!container.querySelector('.rdesk')) logged.push('the report did not open');
    const wrong = container.textContent.match(
      /.{0,24}(undefined|NaN|null|\[object|Infinity).{0,12}/
    );
    if (wrong) logged.push(`it says “${wrong[0]}”`);
  } catch (error) {
    logged.push(`${error.message} ${error.stack?.split('\n')[1]?.trim()}`);
  }
  cleanup();
  return logged.map((line) => line.slice(0, 300));
}

/** A report without its evaluation is not a report; the page shows its own message then. */
const isInsideReport = (path) => path.join('.') !== 'finalEvaluation';

async function sweep(make, show) {
  const found = [];
  for (const path of placesIn(make()).filter(isInsideReport))
    for (const how of Object.keys(DAMAGE))
      for (const problem of await problemsOf(show(damaged(make, path, how))))
        found.push(`${path.join('.')} ${how}: ${problem}`);
  return found;
}

describe('reports saved with something missing', () => {
  beforeEach(() => {
    learner.language = 'en';
    learner.target = 7;
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(Object.entries(widths))(
    'opens every Speaking report on a %s',
    async (_, width) => {
      reportIs(width);
      expect(await sweep(speaking, showSpeaking)).toEqual([]);
    },
    60_000
  );

  it.each(Object.entries(widths))(
    'opens every Writing report on a %s',
    async (_, width) => {
      reportIs(width);
      expect(await sweep(writing, (feedback) => showWriting(feedback))).toEqual([]);
    },
    60_000
  );

  it('opens both Writing tasks together when one of them is damaged', async () => {
    reportIs(widths.desktop);
    expect(await sweep(writing, (feedback) => showWriting(feedback, taskOne()))).toEqual([]);
  }, 60_000);

  it.each(Object.keys(REPORT_STRINGS))('opens in %s, whatever the target', async (language) => {
    learner.language = language;
    for (const target of [null, 4, 5.5, 9]) {
      learner.target = target;
      expect(await problemsOf(showSpeaking(speaking()))).toEqual([]);
      expect(await problemsOf(showWriting(writing()))).toEqual([]);
      expect(await problemsOf(showWriting(writing(), taskOne()))).toEqual([]);
    }
  });
});
