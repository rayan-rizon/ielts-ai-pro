import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SpeakingReport from '@/features/testing/speaking/components/SpeakingReport';

Element.prototype.scrollIntoView ??= () => {};

vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    userProfile: { id: 'u1', target_band_score: 7, settings: { report_language: 'en' } },
  }),
}));
vi.mock('@/features/testing/writing/report/reportLanguagePreference', () => ({
  readSavedReportLanguage: async () => null,
  saveReportLanguage: async () => ({}),
}));
const assist = vi.fn();
vi.mock('@/features/testing/writing/report/reportAssistClient', () => ({
  requestReportAssist: (...args) => assist(...args),
}));

const { FeedbackPanel } =
  await import('@/features/testing/writing/components/WritingTest/components/FeedbackPanel');
const { useWritingTestStore } =
  await import('@/features/testing/writing/store/useWritingTestStore');
const { resetBandModelsForTests } = await import('@/features/testing/writing/report/useBandModels');

const long = (lead) =>
  `${lead}, free education give more people the chance to study and tuition fees are a heavy burden for many poor families, so the country loses talented workers because they cannot go to university.`;
const essay = [
  'Some people believe university should be free for every student while others think students should pay for it themselves.',
  long('Firstly'),
  long('Secondly'),
  'In conclusion I strongly believe university should be free because it pays for itself over time and helps everyone in society.',
]
  .map((text) => `<p>${text}</p>`)
  .join('');

const report = (taskType, overallBand, extra) => ({
  overallBand,
  taskType,
  wordCount: 268,
  sourceFingerprint: taskType,
  originalSource: essay,
  summary: 'Your position is clear.',
  criteriaScores: {
    [taskType === 'Task 1' ? 'TaskAchievement' : 'TaskResponse']: overallBand,
    CoherenceAndCohesion: overallBand,
    LexicalResource: overallBand,
    GrammaticalRangeAndAccuracy: overallBand - 0.5,
  },
  priorities: [],
  strengths: [],
  annotations: [
    {
      originalText: 'give more people',
      type: 'grammar',
      severity: 'error',
      replacementText: 'gives more people',
      explanation: 'A singular subject needs a singular verb.',
    },
    { originalText: 'words that moved', type: 'vocabulary', severity: 'error', explanation: 'x' },
  ],
  ...extra,
});

const showWriting = (feedbacks, props) => {
  const current = feedbacks['Task 2'] ?? feedbacks['Task 1'];
  const composite = Object.fromEntries(
    Object.entries(feedbacks)
      .filter(([, value]) => value)
      .map(([type]) => [type, { prompt: type }])
  );
  useWritingTestStore.setState({
    feedbacks,
    currentFeedback: current,
    activeType: current.taskType,
    task: { prompt: 'p' },
    compositeTasks: composite,
    freshlyEvaluatedFeedbacks: [],
  });
  const Panel = () => {
    const feedback = useWritingTestStore((state) => state.currentFeedback);
    return <FeedbackPanel feedback={feedback} reportSessionId="s-1" {...props} />;
  };
  return render(
    <MemoryRouter initialEntries={['/writing-task?view=true']}>
      <Panel />
    </MemoryRouter>
  );
};

describe('desktop writing report', () => {
  beforeEach(() => {
    assist.mockReset();
    resetBandModelsForTests();
    window.localStorage.clear();
  });

  it('opens on both tasks, then on the task and part that is chosen', async () => {
    showWriting({ 'Task 1': report('Task 1', 5.5), 'Task 2': report('Task 2', 7) });

    // (5.5 + 7 + 7) / 3 = 6.5
    expect(await screen.findByRole('heading', { name: /Band 6\.5/ })).toBeInTheDocument();
    expect(screen.getByText('Raise Task 1 first. It is your lowest score.')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Body 1/ })[0]);
    expect(await screen.findByRole('heading', { name: /Band 5\.5/ })).toBeInTheDocument();
    expect(useWritingTestStore.getState().activeType).toBe('Task 1');
    const panel = screen.getByRole('complementary', { name: 'Body 1' });
    expect(within(panel).getByText('gives more people')).toBeInTheDocument();
  });

  it('shows one task without the switch, and keeps a fix it cannot place', async () => {
    showWriting({ 'Task 1': null, 'Task 2': report('Task 2', 7) });
    expect(await screen.findByRole('heading', { name: /Band 7\.0/ })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Choose what to see' })).toBeNull();
    const others = screen.getByRole('region', { name: 'Other fixes' });
    expect(within(others).getByText('words that moved')).toBeInTheDocument();
  });

  it('ticks a fix and puts it in the draft', async () => {
    const onApplyCorrection = vi.fn();
    showWriting(
      { 'Task 1': null, 'Task 2': report('Task 2', 7) },
      {
        onRevise: () => {},
        coachSession: { id: 's-1' },
        coachTaskType: 'Task 2',
        essay: { onApplyCorrection },
      }
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Use in my draft' }));
    expect(onApplyCorrection).toHaveBeenCalledWith(
      expect.objectContaining({
        originalText: 'give more people',
        replacementText: 'gives more people',
      })
    );
    const [box] = screen.getAllByRole('checkbox');
    expect(box).toHaveAttribute('aria-checked', 'true');
  });

  it('asks for a stronger version of an old report only when it is wanted', async () => {
    assist.mockResolvedValue({ paragraphs: [], notesTranslated: false });
    showWriting({ 'Task 1': null, 'Task 2': report('Task 2', 6) });
    const ask = await screen.findByRole('button', { name: /Show Band \d version/ });
    expect(assist).not.toHaveBeenCalled();
    fireEvent.click(ask);
    await waitFor(() => expect(assist).toHaveBeenCalledTimes(1));
  });
});

describe('desktop speaking report', () => {
  const evaluation = {
    overallBand: 6,
    scoreBasis: 'transcript',
    fluency: 6,
    lexical: 6,
    grammar: 5.5,
    pronunciation: null,
    feedback: 'You answered clearly.',
  };
  const show = (props) =>
    render(
      <MemoryRouter>
        <SpeakingReport
          finalEvaluation={evaluation}
          isEvaluating={false}
          showConfetti={false}
          showXPNotification={false}
          testTitle="Speaking Test"
          detailedFeedback={null}
          allPartsPronunciation={{}}
          {...props}
        />
      </MemoryRouter>
    );

  it('says a score was not measured instead of showing a zero', async () => {
    show();
    expect(await screen.findByRole('heading', { name: /Band 6\.0/ })).toBeInTheDocument();
    expect(screen.getAllByText('Not measured').length).toBeGreaterThan(0);
    expect(screen.queryByText('0.0')).toBeNull();
  });

  it('opens an answer from the list with what the learner said', async () => {
    const turn = (text) => [
      { speaker: 'ai', text: `Question about ${text}?` },
      { speaker: 'user', text: `I think ${text} is good.`, durationMs: 4000 },
    ];
    show({ allPartsConversation: { 1: [...turn('food'), ...turn('music')] } });
    fireEvent.click(await screen.findByRole('button', { name: /Question about music/ }));
    expect(screen.getByText('I think music is good.')).toBeInTheDocument();
  });
});
