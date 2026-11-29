function fourCC(bytes: Uint8Array, offset: number) {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

export function sniffSpeakingAudio(bytes: Uint8Array) {
  if (fourCC(bytes, 0) === 'RIFF' && fourCC(bytes, 8) === 'WAVE') return 'audio/wav';
  if (fourCC(bytes, 4) === 'ftyp' && bytes.byteLength >= 12) return 'audio/mp4';
  if (fourCC(bytes, 0) === '\x1a\x45\xdf\xa3') return 'audio/webm';
  return null;
}

export function shouldKeepSpeakingAudio(
  flag: string | undefined,
  optIn: FormDataEntryValue | null,
  admin: boolean
) {
  return optIn === '1' && (flag === 'all' || (flag === 'admin' && admin));
}

export function speakingAudioLinkSeconds(expiryMs: number, nowMs: number) {
  if (!Number.isFinite(expiryMs)) return 0;
  return Math.min(600, Math.max(0, Math.floor((expiryMs - nowMs) / 1000)));
}

function validPeak(value: unknown) {
  if (typeof value !== 'number') return false;
  return [Number.isInteger(value), value >= 0, value <= 100].every(Boolean);
}

export function readSpeakingAudioPeaks(value: FormDataEntryValue | null): number[] {
  if (typeof value !== 'string') return [];
  if (value.length > 256) return [];
  try {
    const peaks: unknown = JSON.parse(value);
    if (!Array.isArray(peaks) || peaks.length !== 48) return [];
    return peaks.every(validPeak) ? peaks : [];
  } catch {
    return [];
  }
}

/** Compares a bearer secret without stopping at the first differing byte. */
export function sameSecret(given: string | null, expected: string) {
  const a = new TextEncoder().encode(given ?? '');
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}
