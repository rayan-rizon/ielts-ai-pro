import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SpeakingReport from '@/features/testing/speaking/components/SpeakingReport';
import { FeedbackPanel } from '@/features/testing/writing/components/WritingTest/components/FeedbackPanel';
import { useWritingTestStore } from '@/features/testing/writing/store/useWritingTestStore';

vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    userProfile: { id: 'u1', target_band_score: 7, settings: { report_language: 'en' } },
  }),
}));

const PHONE = 350;
const DESKTOP = 1100;

/** jsdom lays nothing out, so the report is told how wide it is. */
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

const turn = (question, answer) => [
  { speaker: 'ai', text: question },
  { speaker: 'user', text: answer, durationMs: 4000 },
];

const showSpeaking = () =>
  render(
    <MemoryRouter>
      <SpeakingReport
        finalEvaluation={{
          overallBand: 6,
          fluency: 6,
          lexical: 6,
          grammar: 5.5,
          pronunciation: 6,
          feedback: 'You answered clearly.',
        }}
        isEvaluating={false}
        testTitle="Speaking Test"
        detailedFeedback={null}
        allPartsPronunciation={{}}
        allPartsConversation={{
          1: [
            ...turn('Do you like food?', 'I think food is good.'),
            ...turn('Do you like music?', 'I think music is good.'),
          ],
        }}
      />
    </MemoryRouter>
  );

const essay = [
  'Some people believe university should be free for every student.',
  'Firstly, free education give more people the chance to study at a good university.',
  'Secondly, a country need workers with skills, so everyone gains from this over time.',
  'In conclusion I believe university should be free because it helps everyone in society.',
]
  .map((text) => `<p>${text}</p>`)
  .join('');

const fix = (originalText, replacementText) => ({
  originalText,
  replacementText,
  type: 'grammar',
  severity: 'error',
  explanation: `Why ${replacementText}.`,
});

const showWriting = () => {
  const feedback = {
    overallBand: 6,
    taskType: 'Task 2',
    wordCount: 268,
    sourceFingerprint: 'phone',
    originalSource: essay,
    summary: 'Your position is clear.',
    criteriaScores: { TaskResponse: 6, CoherenceAndCohesion: 6, LexicalResource: 6 },
    annotations: [fix('give more', 'gives more'), fix('need workers', 'needs workers')],
  };
  useWritingTestStore.setState({
    feedbacks: { 'Task 1': null, 'Task 2': feedback },
    currentFeedback: feedback,
  });
  return render(
    <MemoryRouter>
      <FeedbackPanel feedback={feedback} />
    </MemoryRouter>
  );
};

const follows = (first, second) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('the reports on a phone', () => {
  let scrolled;
  beforeEach(() => {
    Element.prototype.scrollIntoView ??= () => {};
    scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('lists the sections of the report and goes to the one tapped', () => {
    reportIs(PHONE);
    showSpeaking();
    const bar = screen.getByRole('navigation', { name: 'Go to a section' });
    for (const name of ['Fix these first', 'Your answers', 'Pronunciation practice'])
      expect(within(bar).getByRole('button', { name })).toBeInTheDocument();

    fireEvent.click(within(bar).getByRole('button', { name: 'Your answers' }));
    expect(scrolled.mock.contexts.at(-1)).toBe(
      screen.getByRole('heading', { name: 'Your answers' })
    );
  });

  it('puts numbered questions above the answer instead of a long list', () => {
    reportIs(PHONE);
    showSpeaking();
    const strip = screen.getByRole('group', { name: 'Answers: 2' });
    const [first, second] = within(strip).getAllByRole('button');
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('I think food is good.')).toBeInTheDocument();

    fireEvent.click(second);
    expect(second).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('I think music is good.')).toBeInTheDocument();
    expect(screen.queryByText('I think food is good.')).not.toBeInTheDocument();
    // The questions are not listed a second time.
    expect(screen.queryByRole('button', { name: /Do you like music/ })).not.toBeInTheDocument();
  });

  it('opens the fixes right under the paragraph that was tapped', () => {
    reportIs(PHONE);
    showWriting();
    const sheet = screen.getByRole('region', { name: 'Your essay, marked' });
    const [first, second] = ['Body 1', 'Body 2'].map((name) =>
      within(screen.getByRole('region', { name: 'Mistakes in each part' })).getByRole('button', {
        name: new RegExp(name),
      })
    );
    fireEvent.click(first);
    expect(within(sheet).getByRole('complementary', { name: 'Body 1' })).toHaveTextContent(
      'Why gives more.'
    );

    fireEvent.click(second);
    const open = within(sheet).getByRole('complementary', { name: 'Body 2' });
    expect(open).toHaveTextContent('Why needs workers.');
    expect(follows(sheet.querySelector('[data-paragraph="2"]'), open)).toBe(true);
    expect(follows(open, sheet.querySelector('[data-paragraph="3"]'))).toBe(true);
  });

  it('keeps the wide layout on a wide screen', () => {
    reportIs(DESKTOP);
    showSpeaking();
    expect(screen.queryByRole('navigation', { name: 'Go to a section' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Answers: 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Do you like music/ })).toBeInTheDocument();
  });
});
