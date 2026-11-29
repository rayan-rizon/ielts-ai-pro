import { describe, expect, it } from 'vitest';
import * as text from '../../../supabase/functions/_shared/speakingReportText';

const report = {
  finalEvaluation: {
    feedback: 'Develop each answer.',
    strengths: ['Clear voice.'],
    partScores: { part1: { keyObservation: 'Give a reason.', band: 6 } },
  },
  detailedFeedback: {
    questions: [
      {
        question: 'What is your hobby?',
        candidateAnswer: 'I play music.',
        suggestedAnswer: 'I play music with my friends.',
        why: 'You sound natural.',
        grammaticalErrors: [
          {
            incorrect: 'play a music',
            correct: 'play music',
            explanation: 'Music is uncountable.',
          },
        ],
      },
    ],
  },
};

describe('Speaking report translations', () => {
  it('selects explanations and leaves the candidate, questions, corrections and samples in English', () => {
    expect(text.collectSpeakingReportText?.(report)).toEqual({
      'finalEvaluation.feedback': 'Develop each answer.',
      'finalEvaluation.strengths.0': 'Clear voice.',
      'finalEvaluation.partScores.part1.keyObservation': 'Give a reason.',
      'detailedFeedback.questions.0.why': 'You sound natural.',
      'detailedFeedback.questions.0.grammaticalErrors.0.explanation': 'Music is uncountable.',
    });
  });

  it('finds explanations in historical Speaking reports', () => {
    const saved = text.speakingTranslationReport({
      finalEvaluation: {
        improvements: [{ criterion: 'Fluency', suggestion: 'Build on each point.' }],
        part_scores: { 'Part 2': { observation: 'Develop the example.' } },
      },
      detailedFeedback: {
        0: { part: 2, question: 'Tell me about a song.', feedback: 'Add a reason.' },
      },
    });
    expect(text.collectSpeakingReportText(saved)).toMatchObject({
      'finalEvaluation.improvements.0.suggestion': 'Build on each point.',
      'finalEvaluation.part_scores.Part 2.observation': 'Develop the example.',
      'detailedFeedback.questions.0.feedback': 'Add a reason.',
    });
  });

  it('applies only the explanations on the allowlist', () => {
    const result = text.applySpeakingReportText?.(report, {
      'detailedFeedback.questions.0.candidateAnswer': 'changed',
      'detailedFeedback.questions.0.why': 'গুছিয়ে বলেছেন।',
      'finalEvaluation.feedback': 'উত্তরগুলো আরও বিস্তারিত করুন।',
    });
    expect(result?.finalEvaluation.feedback).toBe('উত্তরগুলো আরও বিস্তারিত করুন।');
    expect(result?.detailedFeedback.questions[0]).toMatchObject({
      candidateAnswer: 'I play music.',
      why: 'গুছিয়ে বলেছেন।',
    });
    expect(report.finalEvaluation.feedback).toBe('Develop each answer.');
  });
});
