import { describe, expect, it } from 'vitest';
import * as policy from '../../../supabase/functions/_shared/speakingAudioPolicy';

describe('private Speaking audio policy', () => {
  it('recognizes the bytes of the three supported recording containers', () => {
    const wav = new TextEncoder().encode('RIFF0000WAVE');
    const mp4 = new TextEncoder().encode('0000ftypM4A ');
    const ebml = Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3);
    expect(policy.sniffSpeakingAudio?.(wav)).toBe('audio/wav');
    expect(policy.sniffSpeakingAudio?.(mp4)).toBe('audio/mp4');
    expect(policy.sniffSpeakingAudio?.(ebml)).toBe('audio/webm');
    expect(policy.sniffSpeakingAudio?.(new TextEncoder().encode('not audio'))).toBeNull();
  });

  it('only admits explicitly opted-in clients under an enabled rollout', () => {
    expect(policy.shouldKeepSpeakingAudio?.('off', '1', true)).toBe(false);
    expect(policy.shouldKeepSpeakingAudio?.('all', null, false)).toBe(false);
    expect(policy.shouldKeepSpeakingAudio?.('admin', '1', false)).toBe(false);
    expect(policy.shouldKeepSpeakingAudio?.('admin', '1', true)).toBe(true);
    expect(policy.shouldKeepSpeakingAudio?.('all', '1', false)).toBe(true);
  });

  it('caps links to ten minutes and rounds down to the instant of expiry', () => {
    expect(policy.speakingAudioLinkSeconds?.(500, 1000)).toBe(0);
    expect(policy.speakingAudioLinkSeconds?.(4567, 1000)).toBe(3);
    expect(policy.speakingAudioLinkSeconds?.(900000, 1000)).toBe(600);
  });

  it('drops malformed waveform data', () => {
    const good = Array.from({ length: 48 }, () => 55);
    expect(policy.readSpeakingAudioPeaks?.(JSON.stringify(good))).toEqual(good);
    expect(policy.readSpeakingAudioPeaks?.(JSON.stringify([101, ...good.slice(1)]))).toEqual([]);
    expect(policy.readSpeakingAudioPeaks?.('bad')).toEqual([]);
  });

  it('compares the cleanup secret exactly, including length', () => {
    expect(policy.sameSecret('Bearer abc', 'Bearer abc')).toBe(true);
    expect(policy.sameSecret('Bearer abd', 'Bearer abc')).toBe(false);
    expect(policy.sameSecret('Bearer abc!', 'Bearer abc')).toBe(false);
    expect(policy.sameSecret(null, 'Bearer abc')).toBe(false);
  });
});
