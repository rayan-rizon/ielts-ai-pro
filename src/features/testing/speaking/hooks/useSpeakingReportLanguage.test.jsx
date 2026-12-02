import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSpeakingReportLanguage } from './useSpeakingReportLanguage';

const { edge } = vi.hoisted(() => ({ edge: vi.fn() }));
vi.mock('@/utils/api', () => ({ callEdgeFunction: edge }));
vi.mock('@/features/testing/writing/report/useReportLanguage', () => ({
  useReportLanguage: () => ({ language: 'bn', preparing: false }),
}));

const report = {
  finalEvaluation: { generatedAt: '2026-11-28', feedback: 'Develop each answer.' },
};
const translated = {
  data: { translations: { 'finalEvaluation.feedback': 'উত্তরগুলো আরও বিস্তারিত করুন।' } },
};
const renderLanguage = (fresh) =>
  renderHook(() =>
    useSpeakingReportLanguage({
      sessionId: 'speaking-attempt',
      enabled: true,
      fresh,
      report,
    })
  );

describe('Speaking report language', () => {
  beforeEach(() => {
    edge.mockReset();
  });

  it('opens saved feedback without translating and only spends after a matching explicit quote', async () => {
    edge.mockResolvedValueOnce({ data: { translations: null } });
    const { result } = renderLanguage(false);
    await waitFor(() => expect(result.current.status).toBe('none'));
    expect(result.current.pickerLanguage).toBe('en');
    expect(result.current.shownLanguage).toBe('en');

    edge
      .mockRejectedValueOnce({ details: { code: 'credit_required', creditCost: 0.15 } })
      .mockResolvedValueOnce(translated);
    act(() => result.current.onChange('bn'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const request = { sessionId: 'speaking-attempt', operation: 'translate', language: 'bn' };
    expect(edge.mock.calls).toEqual([
      ['speaking-report-assist', { ...request, cachedOnly: true }],
      ['speaking-report-assist', request],
      ['speaking-report-assist', { ...request, useCredit: true }],
    ]);
    expect(result.current.shown.finalEvaluation.feedback).toBe(
      translated.data.translations['finalEvaluation.feedback']
    );
  });

  it('restores a saved translation after reopening without requesting credit', async () => {
    edge.mockResolvedValueOnce(translated);
    const { result } = renderLanguage(false);
    expect(result.current.restoring).toBe(true);
    await waitFor(() => expect(result.current.shownLanguage).toBe('bn'));
    expect(result.current.restoring).toBe(false);
    expect(result.current.pickerLanguage).toBe('bn');
    expect(edge.mock.calls).toEqual([
      [
        'speaking-report-assist',
        { sessionId: 'speaking-attempt', operation: 'translate', language: 'bn', cachedOnly: true },
      ],
    ]);
  });

  it('uses the saved language for a new report and never accepts a charge on its own', async () => {
    edge.mockRejectedValue({ details: { code: 'credit_required', creditCost: 0.15 } });
    const { result } = renderLanguage(true);
    await waitFor(() => expect(result.current.status).toBe('credit_required'));
    expect(result.current.language).toBe('bn');
    expect(edge).toHaveBeenCalledTimes(1);
    expect(edge.mock.calls[0][1]).not.toHaveProperty('useCredit');
  });
});
