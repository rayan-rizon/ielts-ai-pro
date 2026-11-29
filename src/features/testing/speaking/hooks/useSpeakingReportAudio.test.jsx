import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useSpeakingReportAudio } from './useSpeakingReportAudio';

const { callEdgeFunction } = vi.hoisted(() => ({ callEdgeFunction: vi.fn() }));
vi.mock('@/utils/api', () => ({ callEdgeFunction }));

it('uses the flat playback payload returned by speaking-audio', async () => {
  const clip = { turnId: 'answer-1', url: 'https://example.test/private-recording.wav' };
  callEdgeFunction.mockResolvedValue({
    state: 'available',
    expiresAt: '2026-11-30T11:00:00Z',
    clips: [clip],
    pending: false,
  });
  const { result } = renderHook(() => useSpeakingReportAudio('saved-attempt', true));
  await waitFor(() => expect(result.current.clips).toEqual([clip]));
  expect(result.current.state).toBe('available');
});
