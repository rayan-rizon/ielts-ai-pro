import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import SpeakingReport from '@/features/testing/speaking/components/SpeakingReport';
import TopFixPanel from '@/features/testing/speaking/components/report/TopFixPanel';
import { buildSpeakingReport } from '@/features/testing/speaking/utils/buildSpeakingReport';

const finalEvaluation = {
  overallBand: 6.5,
  scoreBasis: 'audio',
  fluency: 6,
  lexical: 7,
  grammar: 6.5,
  pronunciation: 6.5,
  feedback: 'You communicate clearly, but your longer answers need more supporting detail.',
  targetBandTips: 'Develop each main idea with a reason and a specific example.',
  criterionNotes: {
    fluency: 'Generally fluent with occasional hesitation.',
    lexical: 'A useful range with some repetition.',
    grammar: 'Complex forms are attempted with mixed accuracy.',
    pronunciation: 'Usually clear and easy to understand.',
  },
  strengths: ['Answered questions directly.'],
  improvements: [{ criterion: 'Development', suggestion: 'Add a concrete example.' }],
  partScores: {
    part1: { band: 6.5, keyObservation: 'Direct answers.' },
    part2: { band: 6, keyObservation: 'Needs more detail.' },
    part3: { band: 6.5, keyObservation: 'Relevant ideas.' },
  },
};

describe('speaking report', () => {
  it('shows the saved test date when an older report is reopened', () => {
    render(
      <MemoryRouter>
        <SpeakingReport finalEvaluation={finalEvaluation} testDate="2026-08-10T12:00:00Z" />
      </MemoryRouter>
    );
    expect(screen.getByText(/10 Aug 2026/)).toBeInTheDocument();
  });
  it('leads with the band and one next step, then answer lengths and a practice plan', () => {
    render(
      <MemoryRouter>
        <SpeakingReport
          finalEvaluation={finalEvaluation}
          isEvaluating={false}
          showConfetti={false}
          showXPNotification={false}
          testTitle="Cambridge IELTS 21 - Speaking Test 1"
          detailedFeedback={null}
          allPartsPronunciation={{}}
          allPartsConversation={{
            1: [
              { speaker: 'ai', text: 'Where did you grow up?' },
              { speaker: 'user', text: 'In Dhaka.', durationMs: 3000 },
              { speaker: 'ai', text: 'Do you like it there?' },
              { speaker: 'user', text: 'Yes, it is busy.', durationMs: 4000 },
            ],
          }}
        />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Cambridge IELTS 21 - Speaking Test 1' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download PDF/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Make your answers longer' })).toBeInTheDocument();
    expect(
      screen.getByText('2 of your 2 answers were shorter than the target.')
    ).toBeInTheDocument();
    expect(screen.getByText('How much you said')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Practise next' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'Where did you grow up?' })).toBeInTheDocument();
  });

  it.each([
    [
      'bn',
      'উত্তরগুলো আরও বিস্তারিত করুন',
      'আপনার ২টি উত্তরের মধ্যে ২টি নির্ধারিত দৈর্ঘ্যের চেয়ে ছোট ছিল।',
    ],
    ['id', 'Kembangkan jawaban Anda', '2 dari 2 jawaban Anda lebih pendek dari target.'],
  ])('localizes the next-step card for an existing report in %s', (language, title, evidence) => {
    const report = buildSpeakingReport({
      language,
      finalEvaluation,
      allPartsConversation: {
        1: [
          { speaker: 'ai', text: 'Where did you grow up?' },
          { speaker: 'user', text: 'In Dhaka.', durationMs: 3000 },
          { speaker: 'ai', text: 'Do you like it there?' },
          { speaker: 'user', text: 'Yes, it is busy.', durationMs: 4000 },
        ],
      },
    });

    render(<TopFixPanel fix={report.topFix} language={language} />);

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(evidence)).toBeInTheDocument();
    expect(screen.getByText('In Dhaka.')).toBeInTheDocument();
    expect(screen.queryByText(/Give your answer. Then say why/)).not.toBeInTheDocument();
  });

  it('switches parts and shows an empty part honestly for a report without saved answers', () => {
    const { partScores: _partScores, ...historicalEvaluation } = finalEvaluation;

    render(
      <MemoryRouter>
        <SpeakingReport
          finalEvaluation={historicalEvaluation}
          isEvaluating={false}
          showConfetti={false}
          showXPNotification={false}
          testTitle="Historical Speaking Test"
          detailedFeedback={null}
          allPartsPronunciation={{}}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('No answers were saved for this test')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Part 2/ }));
    expect(screen.getByText('No answer recorded in Part 2')).toBeInTheDocument();
  });

  it('renders a historical deep dive saved as an object with numeric question keys', () => {
    render(
      <MemoryRouter>
        <SpeakingReport
          finalEvaluation={finalEvaluation}
          isEvaluating={false}
          showConfetti={false}
          showXPNotification={false}
          testTitle="Historical Speaking Test"
          detailedFeedback={{
            0: {
              part: 1,
              question: 'Where did you grow up?',
              candidateAnswer: 'I grew up in Dhaka.',
              grammaticalErrors: [],
              topicDrift: 'null',
              suggestedAnswer: 'Well, I grew up in Dhaka, and it was a lively place.',
              feedback: 'You answered directly and added a relevant detail.',
            },
            model: 'gemini-2.5-flash',
          }}
          allPartsPronunciation={{}}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText('Where did you grow up?').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Well, I grew up in Dhaka, and it was a lively place.').length
    ).toBeGreaterThan(0);
  });

  it('does not render a numeric band or deep dive when evidence is insufficient', () => {
    render(
      <MemoryRouter>
        <SpeakingReport
          finalEvaluation={{
            assessmentStatus: 'insufficient_evidence',
            overallBand: null,
            feedback: 'A reliable IELTS band could not be assigned.',
            targetBandTips: 'Complete at least two parts with relevant answers.',
          }}
          isEvaluating={false}
          showConfetti={false}
          showXPNotification={false}
          testTitle="Incomplete Speaking Test"
          allPartsPronunciation={{}}
        />
      </MemoryRouter>
    );

    expect(screen.getByTestId('insufficient-speaking-evidence')).toBeInTheDocument();
    expect(screen.getByText('No band assigned')).toBeInTheDocument();
    expect(screen.queryByText('Your answers')).not.toBeInTheDocument();
  });

  it('shows intonation & rhythm, 25% weights, linking words, and avoids duplicate sound lists', () => {
    render(
      <MemoryRouter>
        <SpeakingReport
          finalEvaluation={finalEvaluation}
          isEvaluating={false}
          showConfetti={false}
          showXPNotification={false}
          testTitle="Cambridge IELTS 21 - Speaking Test 2"
          detailedFeedback={null}
          allPartsPronunciation={{
            1: [
              {
                provider: 'azure-speech',
                pronunciationScore: 6.5,
                providerScores: { accuracy: 82, fluency: 78, prosody: 76 },
                problematicSounds: ['/θ/'],
                wordLevelFeedback: [
                  { word: 'think', issue: 'articulation accuracy 60/100', severity: 'moderate' },
                ],
              },
            ],
          }}
          allPartsConversation={{
            1: [
              { speaker: 'ai', text: 'Do you enjoy reading?' },
              {
                speaker: 'user',
                text: 'Yes, for example I read novels every night. However, I also enjoy podcasts.',
                durationMs: 22000,
              },
            ],
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('intonation & rhythm')).toBeInTheDocument();
    expect(screen.getByText('76')).toBeInTheDocument();
    expect(screen.getAllByText('25%')).toHaveLength(4);
    expect(screen.getByText(/Linking words used:/)).toBeInTheDocument();
    expect(screen.getByText(/for example, however/)).toBeInTheDocument();
    // Sounds to work on should appear only once (in PronunciationCard, not duplicated in CriteriaDetailPanel)
    expect(screen.getAllByText(/Sounds to work on:/)).toHaveLength(1);
  });
});
