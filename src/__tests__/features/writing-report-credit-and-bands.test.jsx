import React from 'react';
import { render, renderHook, screen, waitFor, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const assist = vi.hoisted(() => ({ request: null }));
vi.mock('@/features/testing/writing/report/reportAssistClient', () => ({
  requestReportAssist: (request) => assist.request(request),
  forgetReportAssistAnswer: vi.fn(),
}));

import { useTranslatedReport } from '@/features/testing/writing/report/useTranslatedReport';
import { bandsAbove } from '@/features/testing/writing/report/useReportContent';
import { reportedWords } from '@/features/testing/writing/report/reportViewModel';
import { LanguageNotice } from '@/features/testing/writing/report/components/ReportToolbar';
import { reportT } from '@/features/testing/writing/report/reportStrings';
import EssayWords from '@/components/writing/EssayWords';

const feedback = { taskType: 'Task 2', summary: 'Your position is clear.', generatedAt: 'g1' };
const refuse = (code) => Object.assign(new Error(code), { code, creditCost: 0.15 });
const use = (allowCredit = false) =>
  renderHook(function useBanglaFeedback() {
    return useTranslatedReport({ feedback, sessionId: 's1', language: 'bn', allowCredit });
  });

describe('spending a review on a translation', () => {
  beforeEach(() => {
    assist.request = vi.fn(async (request) => {
      if (!request.useCredit) throw refuse('credit_required');
      return { translations: { summary: 'অনুবাদ' } };
    });
  });

  it('never sends a charge on its own, and keeps English when credit is required', async () => {
    const { result } = use();
    await waitFor(() => expect(result.current.status).toBe('price_unavailable'));
    expect(result.current.shown.summary).toBe(feedback.summary);
    expect(assist.request.mock.calls.every(([request]) => !request.useCredit)).toBe(true);
  });

  it('retries a confirmed price automatically after the learner selects a language', async () => {
    const { result } = use(true);
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.shown.summary).toBe('অনুবাদ');
    expect(assist.request.mock.calls.map(([request]) => request.useCredit)).toEqual([
      undefined,
      true,
    ]);
  });

  it('does not spend credit if the reported price is different', async () => {
    assist.request = vi.fn(async () => {
      throw Object.assign(refuse('credit_required'), { creditCost: 0.5 });
    });
    const { result } = use(true);
    await waitFor(() => expect(result.current.status).toBe('price_unavailable'));
    expect(assist.request).toHaveBeenCalledTimes(1);
  });

  it('says when no review is left', async () => {
    assist.request = vi.fn(async (request) => {
      throw refuse(request.useCredit ? 'no_credit' : 'credit_required');
    });
    const { result } = use(true);
    await waitFor(() => expect(result.current.status).toBe('no_credit'));
  });

  it('shows English with a retry if a server returns an incomplete translation', async () => {
    assist.request = vi
      .fn()
      .mockResolvedValueOnce({ translations: {} })
      .mockResolvedValueOnce({ translations: { summary: 'আপনার অবস্থান স্পষ্ট।' } });
    const { result } = use();
    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(result.current.shown).toBe(feedback);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });

  it('reports the English fallback for a report without a saved attempt', () => {
    const { result } = renderHook(() => useTranslatedReport({ feedback, language: 'bn' }));
    expect(result.current.status).toBe('unavailable');
    expect(assist.request).not.toHaveBeenCalled();
  });

  it('removes the small progress message when the translation is ready', () => {
    const t = reportT('bn');
    const { rerender } = render(<LanguageNotice t={t} status="loading" />);
    expect(screen.getByRole('status')).toHaveTextContent(t('translating', { language: 'বাংলা' }));
    rerender(<LanguageNotice t={t} status="ready" />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('bands worth comparing with', () => {
  it.each([
    [5.5, [7, 8]],
    [6.5, [7, 8]],
    [7, [8]],
    [7.5, [8]],
    [8, []],
    [8.5, []],
  ])('score %s offers %j', (score, bands) => expect(bandsAbove(score)).toEqual(bands));
});

describe('the words and linking section beside the report', () => {
  const vocabulary = ['good', 'big', 'bad', 'many'].map((original) => ({
    original,
    alternatives: [`better ${original}`],
  }));
  const analysis = {
    linking: [{ category: 'Contrast', phrases: ['however'] }],
    repeatedWords: [],
    paragraphOpenings: [],
    paragraphCount: 1,
  };
  const show = (language, words = vocabulary) =>
    render(
      <EssayWords
        t={reportT(language)}
        text="It is good. However, it is big, bad and many."
        vocabularyEnhancements={words}
        reportedVocabulary={reportedWords(words).map((entry) => entry.original)}
        writingAnalysis={analysis}
      />
    );

  it('is shown in the report language, with the learner’s words left alone', () => {
    show('bn');
    for (const key of ['wlTitle', 'wlLinkingTitle', 'linkContrast'])
      expect(screen.getByText(reportT('bn')(key))).toBeTruthy();
    expect(screen.queryByText('Words and linking')).toBeNull();
    expect(screen.getByText('however')).toBeTruthy();
  });

  it('only lists words the report has not already shown', () => {
    show('en');
    expect(screen.getByText('better many')).toBeTruthy();
    expect(screen.queryByText('better good')).toBeNull();
  });

  it('drops the word cards when the report shows them all', () => {
    show('en', vocabulary.slice(0, 3));
    expect(screen.queryByText('Better words for this essay')).toBeNull();
    expect(screen.getByText('Linking words you used')).toBeTruthy();
  });
});
