import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import SpeakingReport from '@/features/testing/speaking/components/SpeakingReport';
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
    expect(screen.getByRole('heading', { name: 'Band 6.5. Next step: 7.0.' })).toBeInTheDocument();
    expect(screen.getByText('Raise Fluency first. It is your lowest score.')).toBeInTheDocument();
    const fixes = screen.getByRole('region', { name: 'Fix these first' });
    expect(within(fixes).getByText('Make your answers longer')).toBeInTheDocument();
    expect(fixes).toHaveTextContent('Shorter than the goal: 2 of 2 answers.');
    const answers = screen.getByRole('region', { name: 'Your answers' });
    for (const part of [/Part 1/, /Part 2/, /Part 3/])
      expect(within(answers).getAllByRole('button', { name: part }).length).toBeGreaterThan(0);
    expect(within(answers).getByText('In Dhaka.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your practice this week' })).toBeInTheDocument();
  });

  it.each([
    ['bn', 'উত্তরগুলো আরও বিস্তারিত করুন', 'আপনার ২টি উত্তরের মধ্যে ২টি নির্ধারিত দৈর্ঘ্যের চেয়ে ছোট ছিল।'],
    ['id', 'Kembangkan jawaban Anda', '2 dari 2 jawaban Anda lebih pendek dari target.'],
  ])('localizes the next step for an existing report in %s', (language, title, evidence) => {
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

    expect(report.topFix).toMatchObject({ title, evidence });
    expect(JSON.stringify(report.topFix)).toContain('In Dhaka.');
    expect(JSON.stringify(report.topFix)).not.toMatch(/Give your answer. Then say why/);
  });

  it('says so when a report was saved without its answers', () => {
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

    expect(screen.getByText('No answers were saved for this test.')).toBeInTheDocument();
    // Nothing was read, so nothing may be said about the words in it.
    expect(screen.queryByRole('heading', { name: 'Better words to use' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What worked well' })).toBeInTheDocument();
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

  it('shows rhythm, pace, linking words and the sounds to practise from what was measured', () => {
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

    expect(screen.getByText('Rhythm')).toBeInTheDocument();
    expect(screen.getByText('Linking phrases')).toBeInTheDocument();
    const sounds = screen.getByRole('region', { name: 'Pronunciation practice' });
    expect(sounds).toHaveTextContent('think');
    expect(sounds).not.toHaveTextContent('This test has no sound sample');
  });
});
