import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSpeakingEvaluationLanguage } from './useSpeakingEvaluationLanguage';

const { preference } = vi.hoisted(() => ({
  preference: { needsChoice: true, preparing: false, saveFailed: false, choose: vi.fn() },
}));
vi.mock('@/features/testing/writing/report/useReportLanguage', () => ({
  useReportLanguage: () => preference,
}));
vi.mock('./useSpeakingReportLanguage', () => ({ SPEAKING_TRANSLATION_ENABLED: true }));

describe('Speaking evaluation language gate', () => {
  beforeEach(() => {
    preference.needsChoice = true;
    preference.choose.mockReset().mockImplementation(async () => {
      preference.needsChoice = false;
      return true;
    });
  });

  it('waits for the first saved selection before marking the original answers once', async () => {
    const mark = vi.fn();
    const savedAnswers = { 1: [{ text: 'I walk to school.', speaker: 'user' }] };
    const { result } = renderHook(() => useSpeakingEvaluationLanguage('speaking-session', mark));
    act(() => result.current.request(savedAnswers));
    expect(result.current.prompt).toBe(true);
    expect(mark).not.toHaveBeenCalled();
    await act(() => result.current.choose('bn'));
    await waitFor(() => expect(mark).toHaveBeenCalledExactlyOnceWith(savedAnswers));
    expect(result.current.prompt).toBe(false);
    expect(preference.choose).toHaveBeenCalledExactlyOnceWith('bn');
  });

  it('begins immediately when a learner already saved a language', () => {
    preference.needsChoice = false;
    const mark = vi.fn();
    const { result } = renderHook(() => useSpeakingEvaluationLanguage('speaking-session', mark));
    act(() => result.current.request());
    expect(mark).toHaveBeenCalledTimes(1);
    expect(result.current.prompt).toBe(false);
  });
});
