import React from 'react';
import { CURRENT_EVALUATION_VERSION } from '@/features/testing/shared/evaluationVersion';
import { deskT } from '@/features/testing/report-desk/deskStrings';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import { collectReportText } from '../../../supabase/functions/_shared/writingReportText';
import { REPORT_LANGUAGES } from '../../../supabase/functions/_shared/reportLanguages';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
}

let profile = null;
vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ userProfile: profile }),
}));
const readSaved = vi.fn();
const saveLanguage = vi.fn();
vi.mock('@/features/testing/writing/report/reportLanguagePreference', () => ({
  readSavedReportLanguage: (...args) => readSaved(...args),
  saveReportLanguage: (...args) => saveLanguage(...args),
}));
const saveWord = vi.fn();
vi.mock('@/features/testing/writing/hooks/useWritingVocabularySave', () => ({
  normalizeVocabularyTerm: (word) => String(word).toLowerCase(),
  useWritingVocabularySave: () => ({
    onSaveVocabularyWord: (...args) => saveWord(...args),
    savedVocabularyTerms: new Set(),
    savingVocabularyTerms: new Set(),
  }),
}));
const assist = vi.fn();
vi.mock('@/features/testing/writing/report/reportAssistClient', () => ({
  requestReportAssist: (...args) => assist(...args),
}));

const { FeedbackPanel } =
  await import('@/features/testing/writing/components/WritingTest/components/FeedbackPanel');
const { useWritingTestStore } =
  await import('@/features/testing/writing/store/useWritingTestStore');
const { resetReportLanguageForTests } =
  await import('@/features/testing/writing/report/useReportLanguage');

const body = (lead) =>
  `${lead}, free education give more people the chance to study and tuition fees are a heavy burden for many poor families, so the country loses talented workers because they cannot go to university.`;

const essay = [
  'Some people believe university should be free for every student while others think students should pay for it. In my opinion governments should pay because it helps the whole society.',
  body('Firstly'),
  body('Secondly'),
  'In conclusion I strongly believe university should be free because it pays for itself over time and gives everyone an equal chance to succeed in their life.',
]
  .map((p) => `<p>${p}</p>`)
  .join('');

const feedback = {
  overallBand: 6,
  taskType: 'Task 2',
  wordCount: 268,
  sourceFingerprint: 'abc',
  originalSource: essay,
  summary: 'Your position is clear, but grammar limits the score.',
  criteriaScores: {
    TaskResponse: 7,
    CoherenceAndCohesion: 6,
    LexicalResource: 6,
    GrammaticalRangeAndAccuracy: 5.5,
  },
  priorities: [
    {
      criterion: 'Grammar',
      issue: 'Agreement errors recur.',
      action: 'Check each verb against its subject.',
      evidenceText: 'free education give',
    },
  ],
  annotations: [
    {
      originalText: 'give more people',
      type: 'grammar',
      severity: 'error',
      replacementText: 'gives more people',
      explanation: 'A singular subject needs a singular verb.',
    },
  ],
  strengths: ['A clear position is kept throughout.'],
};

const modelAnswer = (band, language) => ({
  operation: 'model',
  band,
  language,
  notesTranslated: language !== 'en',
  paragraphs: [1, 2].map((index) => ({
    index,
    original: body(index === 1 ? 'Firstly' : 'Secondly'),
    model: `Band ${band} paragraph ${index}: to begin with, free education widens access.`,
    notes: [
      { n: 1, criterion: 'coherence', phrase: 'to begin with', why: `Reason ${band}.` },
      { n: 2, criterion: 'vocabulary', phrase: 'widens access', why: 'A precise phrase.' },
    ],
  })),
});

const bangla = {
  summary: 'আপনার অবস্থান স্পষ্ট।',
  'priorities.0.issue': 'ক্রিয়ার ভুল বারবার হচ্ছে।',
  'priorities.0.action': 'প্রতিটি ক্রিয়ার সঙ্গে কর্তার মিল দেখুন।',
  'annotations.0.explanation': 'একবচন কর্তার সঙ্গে একবচন ক্রিয়া বসে।',
  'strengths.0': 'পুরো লেখায় অবস্থানটি স্পষ্ট।',
};

const { resetBandModelsForTests } = await import('@/features/testing/writing/report/useBandModels');

const renderPanel = ({ archived = false, restored = false, ...props } = {}) => {
  useWritingTestStore.setState({
    feedbacks: { 'Task 1': null, 'Task 2': feedback },
    currentFeedback: feedback,
    freshlyEvaluatedFeedbacks: restored ? [] : [props.feedback || feedback],
  });
  return render(
    <MemoryRouter initialEntries={[archived ? '/writing-task?view=true' : '/writing-task']}>
      <FeedbackPanel feedback={feedback} reportSessionId="s-1" {...props} />
    </MemoryRouter>
  );
};

const translations = () =>
  assist.mock.calls.filter(([request]) => request.operation === 'translate');

describe('Writing report language and comparison', () => {
  beforeEach(() => {
    profile = { id: 'u1', target_band_score: 7, settings: { report_language: 'en' } };
    readSaved.mockReset().mockResolvedValue(null);
    saveLanguage.mockReset().mockResolvedValue({});
    saveWord.mockReset();
    assist
      .mockReset()
      .mockImplementation(async (request) =>
        request.operation === 'translate'
          ? { translations: bangla }
          : modelAnswer(request.band, request.language)
      );
    resetReportLanguageForTests();
    resetBandModelsForTests();
    window.localStorage.clear();
  });

  it('restores previously translated feedback on reopen without starting a new translation', async () => {
    profile.settings.report_language = 'bn';
    renderPanel({ archived: true });
    expect(screen.queryByText(feedback.summary)).not.toBeInTheDocument();
    expect(await screen.findByText(bangla.summary)).toBeInTheDocument();
    expect(translations().map(([request]) => request)).toEqual([
      expect.objectContaining({ language: 'bn', cachedOnly: true }),
    ]);
    expect(translations()[0][0]).not.toHaveProperty('useCredit');
    expect(assist.mock.calls.some(([request]) => request.operation === 'model')).toBe(false);
  });

  it('shows a restored report without a language prompt when opened by its direct link', async () => {
    profile.settings = {};
    renderPanel({ restored: true });
    expect(await screen.findByText(feedback.summary)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(assist).not.toHaveBeenCalled();
  });

  it('keeps the saved English report readable when the server has no 0.15 credit quote', async () => {
    profile.settings.report_language = 'bn';
    assist.mockImplementation(async (request) => {
      if (request.operation === 'translate')
        throw Object.assign(new Error('Translating this report uses one task review.'), {
          code: 'credit_required',
        });
      return modelAnswer(request.band, request.language);
    });
    renderPanel();

    const summary = await screen.findByText(feedback.summary);
    expect(summary.closest('[lang]')).toHaveAttribute('lang', 'en');
    expect(screen.getByText(reportT('bn')('feedbackInEnglish'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: reportT('bn')('pdf') })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /ক্রেডিটে অনুবাদ করুন/ })).toBeNull();
    expect(translations().every(([request]) => !request.useCredit)).toBe(true);
  });

  it('shows an English reader the report without asking or translating', () => {
    renderPanel();
    expect(screen.getByText(feedback.summary)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(translations()).toEqual([]);
  });

  it('translates headings and explanations but leaves the learner’s English alone', async () => {
    profile = { id: 'u1', settings: { report_language: 'bn' } };
    const { container } = renderPanel();

    expect(await screen.findByText('ক্রিয়ার ভুল বারবার হচ্ছে।')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'কেন আপনি 6.0 পেলেন' })).toBeInTheDocument();
    for (const quote of screen.getAllByText('give more people'))
      expect(quote.closest('[lang]')).toHaveAttribute('lang', 'en');
    expect(screen.getAllByText('gives more people').length).toBeGreaterThan(0);
    expect(screen.getAllByText(reportT('bn')('criterionGrammar')).length).toBeGreaterThan(0);
    expect(container.querySelector('#feedback-section')).toHaveAttribute('lang', 'bn');
  });

  it.each(REPORT_LANGUAGES.filter(({ code }) => code !== 'en'))(
    'translates an archived report on selection in $name',
    async ({ code, name, rtl }) => {
      const t = reportT(code);
      const source = {
        ...feedback,
        taskType: 'Task 1',
        taskAnalysis: {
          alignment: 'aligned',
          visualType: 'mixed visuals',
          observedFeatures: ['Library opening hours improved.'],
        },
      };
      const fields = Object.keys(collectReportText(source));
      const localized = Object.fromEntries(
        fields.map((key, index) => [key, `${t('strengthsTitle')} ${index + 10}`])
      );
      let finishTranslation;
      const paidTranslation = new Promise((resolve) => {
        finishTranslation = resolve;
      });
      profile.settings.report_language = code;
      assist.mockImplementation(async (request) => {
        if (request.operation === 'model') return modelAnswer(request.band, code);
        if (request.cachedOnly) return { translations: null };
        if (request.useCredit) return paidTranslation;
        throw Object.assign(new Error('credit_required'), {
          code: 'credit_required',
          creditCost: 0.15,
        });
      });
      const { container } = renderPanel({
        archived: true,
        feedback: source,
        reportSessionId: `s-${code}`,
      });
      expect(await screen.findByText(source.summary)).toBeInTheDocument();
      await waitFor(() => expect(translations()).toHaveLength(1));
      expect(translations()[0][0]).toMatchObject({ cachedOnly: true });
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
      expect(
        screen.getByText(reportT('en')('pickerCreditNote', { cost: '0.15' }))
      ).toBeInTheDocument();
      fireEvent.click(await screen.findByRole('option', { name }));
      await waitFor(() =>
        expect(translations().map(([request]) => request.useCredit)).toEqual([
          undefined,
          undefined,
          true,
        ])
      );
      const progress = t('translating', { language: name });
      expect(screen.getByText(progress)).toBeInTheDocument();
      expect(screen.getByText(source.summary)).toBeInTheDocument();
      expect(container.querySelector('#feedback-section')).toHaveAttribute(
        'dir',
        rtl ? 'rtl' : 'ltr'
      );
      finishTranslation({ translations: localized });

      expect(
        await screen.findByText(t('chartOk', { visual: t('visualMixed') }))
      ).toBeInTheDocument();
      expect(screen.queryByText(progress)).toBeNull();
      for (const key of [
        'summary',
        'strengths.0',
        'taskAnalysis.observedFeatures.0',
        'priorities.0.issue',
      ])
        expect(screen.getByText(localized[key])).toBeInTheDocument();
      expect(screen.queryByText(source.summary)).not.toBeInTheDocument();
    }
  );

  it('lays an Urdu report out right to left with English kept left to right', async () => {
    profile = { id: 'u1', settings: { report_language: 'ur' } };
    const urdu = {
      translations: Object.fromEntries(
        Object.keys(collectReportText(feedback)).map((key) => [key, 'آپ کی رائے واضح ہے۔'])
      ),
    };
    assist.mockImplementation(async (request) =>
      request.operation === 'translate' ? urdu : modelAnswer(request.band, request.language)
    );
    const { container } = renderPanel();

    expect(container.querySelector('#feedback-section')).toHaveAttribute('dir', 'rtl');
    await screen.findByRole('heading', { name: reportT('ur')('whyYouGot', { band: '6.0' }) });
    for (const quote of screen.getAllByText('give more people'))
      expect(quote.closest('[dir]')).toHaveAttribute('dir', 'ltr');
  });

  it('offers an explicit retry and English fallback after a translation fails', async () => {
    profile = { id: 'u1', settings: { report_language: 'id' } };
    const replies = [
      () => Promise.reject(Object.assign(new Error('x'), { code: 'unavailable' })),
      () =>
        Promise.resolve({
          translations: Object.fromEntries(
            Object.keys(collectReportText(feedback)).map((key) => [
              key,
              key === 'summary' ? 'Posisi Anda jelas.' : 'Periksa kembali tulisan Anda.',
            ])
          ),
        }),
    ];
    assist.mockImplementation((request) =>
      request.operation === 'translate'
        ? replies.shift()()
        : Promise.resolve(modelAnswer(request.band, request.language))
    );
    renderPanel();

    expect(await screen.findByText(reportT('id')('translateFailed'))).toBeInTheDocument();
    expect(screen.queryByText(feedback.summary)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: reportT('id')('viewEnglish') })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));

    expect(await screen.findByText('Posisi Anda jelas.')).toBeInTheDocument();
  });

  it('lets the learner change the language from the report', async () => {
    renderPanel();

    fireEvent.keyDown(screen.getByRole('combobox', { name: reportT('en')('reportLanguage') }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('option', { name: 'বাংলা' }));

    expect(saveLanguage).not.toHaveBeenCalled();
    expect(await screen.findByText('আপনার অবস্থান স্পষ্ট।')).toBeInTheDocument();
  });

  it('shows the learner’s target and the score that holds them back', () => {
    renderPanel();
    expect(screen.getByRole('heading', { name: /Band 6\.0/ })).toBeInTheDocument();
    expect(
      screen.getByText('Raise Grammatical Range and Accuracy first. It is your lowest score.')
    ).toBeInTheDocument();
    expect(screen.getByText('Your target')).toBeInTheDocument();
    for (const score of ['7.0', '6.0', '5.5'])
      expect(screen.getAllByText(score).length).toBeGreaterThan(0);
  });

  it('loads a Band example from a saved report only after opening the example', async () => {
    renderPanel({ archived: true });
    expect(assist).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Show Band 7 version' }));
    expect(await screen.findByText('Reason 7.')).toBeInTheDocument();
    expect(assist.mock.calls.map(([request]) => request.operation)).toEqual(['model']);
  });

  it('leaves the target out for a learner who has not set one', () => {
    profile = { id: 'u1', settings: { report_language: 'en' } };
    renderPanel();
    expect(screen.queryByText('Your target')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Band 6\.0/ })).toBeInTheDocument();
  });

  /** The open paragraph, with the stronger version under its fixes. */
  const comparison = () => screen.getByRole('complementary', { name: /^Body/ });
  const bandButton = (name) => within(comparison()).getByRole('button', { name });
  const openPart = (name) =>
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Mistakes in each part' })).getByRole('button', {
        name,
      })
    );
  const modelCalls = () => assist.mock.calls.filter(([request]) => request.operation === 'model');
  const askedFor = () => modelCalls().map(([request]) => request.band);

  it('shows the target band paragraph without a click, once', async () => {
    renderPanel();
    expect(await within(comparison()).findByText('Reason 7.')).toBeInTheDocument();
    expect(modelCalls()).toHaveLength(1);
    expect(modelCalls()[0][0]).toEqual({
      sessionId: 's-1',
      taskType: 'Task 2',
      operation: 'model',
      band: 7,
      language: 'en',
    });
    expect(within(comparison()).queryByRole('button', { name: /Show Band/ })).toBeNull();
    expect(bandButton('Band 7')).toHaveAttribute('aria-pressed', 'true');

    openPart(/Body 2/);
    expect(within(comparison()).getByText(/Band 7 paragraph 2:/)).toBeInTheDocument();

    fireEvent.click(bandButton('Band 8'));
    expect(await within(comparison()).findByText('Reason 8.')).toBeInTheDocument();
    expect(askedFor()).toEqual([7, 8]);
  });

  it('opens on a higher target the learner has set', async () => {
    profile = { id: 'u1', target_band_score: 8, settings: { report_language: 'en' } };
    renderPanel();
    expect(await within(comparison()).findByText('Reason 8.')).toBeInTheDocument();
    expect(askedFor()).toEqual([8]);
    expect(bandButton('Band 8')).toHaveAttribute('aria-pressed', 'true');
  });

  it('moves to the next step once the target is met', async () => {
    profile = { id: 'u1', target_band_score: 6, settings: { report_language: 'en' } };
    renderPanel();
    expect(await within(comparison()).findByText('Reason 7.')).toBeInTheDocument();
    expect(bandButton('Band 7')).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not ask again when the report is opened again', async () => {
    const first = renderPanel();
    first.unmount();
    renderPanel();
    expect(await within(comparison()).findByText('Reason 7.')).toBeInTheDocument();
    expect(modelCalls()).toHaveLength(1);
  });

  it('explains a failed comparison and waits for the learner to try again', async () => {
    let attempts = 0;
    assist.mockImplementation(async (request) => {
      if (request.operation !== 'model') return {};
      if (++attempts === 1) throw Object.assign(new Error('x'), { code: 'rate_limited' });
      return modelAnswer(request.band, request.language);
    });
    const first = renderPanel();
    expect(await within(comparison()).findByRole('alert')).toHaveTextContent(/lot of requests/);

    first.unmount();
    renderPanel();
    expect(within(comparison()).getByRole('alert')).toBeInTheDocument();
    expect(modelCalls()).toHaveLength(1);

    fireEvent.click(within(comparison()).getByRole('button', { name: 'Try again' }));
    expect(await within(comparison()).findByText('Reason 7.')).toBeInTheDocument();
  });

  it('offers no translation or comparison for a report without a saved session', () => {
    profile = { id: 'u1', settings: { report_language: 'bn' } };
    renderPanel({ reportSessionId: undefined });
    expect(assist).not.toHaveBeenCalled();
    expect(screen.queryByText(deskT('bn')('strongerTitle'))).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: reportT('bn')('viewEnglish') }));
    expect(screen.getByText(feedback.summary)).toBeInTheDocument();
  });

  it('counts the mistakes in each part, then shows the marked essay beside its fixes', () => {
    renderPanel();
    const parts = screen.getByRole('region', { name: 'Mistakes in each part' });
    for (const name of [/Introduction/, /Body 1/, /Body 2/, /Conclusion/])
      expect(within(parts).getByRole('button', { name })).toBeInTheDocument();

    // It opens on the paragraph with most to fix.
    const open = screen.getByRole('complementary', { name: 'Body 1' });
    expect(within(open).getByText('gives more people')).toBeInTheDocument();
    expect(within(open).getByText('A singular subject needs a singular verb.')).toBeInTheDocument();
    const essayCard = screen.getByRole('region', { name: 'Your essay, marked' });
    expect(within(essayCard).getByText('give more people')).toBeInTheDocument();
    expect(
      parts.compareDocumentPosition(essayCard) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('adds no card about the unwritten task; its tab and library card lead there', () => {
    useWritingTestStore.setState({
      session: {
        id: 's-1',
        is_completed: true,
        score: 6.5,
        evaluation_status: 'complete',
        evaluation_version: CURRENT_EVALUATION_VERSION,
        test_mode: 'practice',
      },
      compositeTasks: { 'Task 1': { prompt: 'a' }, 'Task 2': { prompt: 'b' } },
      activeType: 'Task 2',
    });
    renderPanel();
    expect(screen.queryByRole('region', { name: /isn’t written yet/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Write Task 1' })).not.toBeInTheDocument();
  });

  it('puts the fixes before the praise, and ends with what to practise', () => {
    renderPanel();
    const order = [
      'Fix these first',
      'Your essay, marked',
      'What worked well',
      'Your practice this week',
    ].map((name) => screen.getByRole('heading', { name }));
    for (let i = 1; i < order.length; i += 1)
      expect(
        order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
  });

  it('turns this essay’s mistakes into drills with somewhere to go', () => {
    renderPanel();
    const next = screen.getByRole('region', { name: 'Your practice this week' });

    expect(within(next).getByText('Rewrite Body 1')).toBeInTheDocument();
    expect(within(next).getByText('Practise grammar and spelling')).toBeInTheDocument();
    expect(within(next).getByRole('link', { name: /Open Grammar Lab/ })).toHaveAttribute(
      'href',
      '/grammar'
    );
    expect(screen.getByRole('link', { name: /Write another essay/ })).toHaveAttribute(
      'href',
      '/writing'
    );
    // Ask Ava needs a coaching session; this report has none.
    expect(screen.queryByText('Ask Ava about this report')).not.toBeInTheDocument();
  });

  it('opens the stronger version of the paragraph a drill names', () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    renderPanel();
    const next = screen.getByRole('region', { name: 'Your practice this week' });
    openPart(/Body 2/);
    expect(comparison()).toHaveAccessibleName('Body 2');
    scrolled.mockClear();

    fireEvent.click(within(next).getByRole('button', { name: 'See a stronger version' }));

    expect(comparison()).toHaveAccessibleName('Body 1');
    expect(scrolled).toHaveBeenCalled();
    scrolled.mockRestore();
  });

  it('saves a suggested word to the learner’s vocabulary', async () => {
    const richer = {
      ...feedback,
      vocabularyEnhancements: [
        { original: 'heavy', alternatives: ['substantial', 'considerable'], context: 'x' },
      ],
    };
    useWritingTestStore.setState({ feedbacks: { 'Task 1': null, 'Task 2': richer } });
    render(
      <MemoryRouter>
        <FeedbackPanel feedback={richer} reportSessionId="s-1" />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save: substantial' }));

    expect(saveWord).toHaveBeenCalledWith(
      expect.objectContaining({ word: 'substantial', original: 'heavy' })
    );
  });

  it('renders a report saved before summaries and priorities existed', () => {
    const legacy = {
      overallBand: 7,
      taskType: 'Task 2',
      criteriaScores: { TaskResponse: 7, CoherenceAndCohesion: 7 },
      weaknesses: ['Linking is repetitive.'],
      suggestions: ['Vary how you link ideas.'],
      corrections: [{ original: 'a informations', correction: 'information', explanation: 'x' }],
      strengths: ['Clear.'],
      annotations: [],
    };
    render(
      <MemoryRouter>
        <FeedbackPanel feedback={legacy} reportSessionId="s-2" />
      </MemoryRouter>
    );
    expect(screen.getByText('Linking is repetitive.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Mistakes in each part' })).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});
