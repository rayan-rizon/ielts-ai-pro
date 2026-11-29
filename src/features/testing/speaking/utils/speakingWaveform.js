// Time-normalised recorder levels. Keep only 48 integers with the saved clip.
export function speakingWaveform(levels) {
  if (!levels?.length) return [];
  const peaks = Array(48).fill(0);
  levels.forEach((level, index) => {
    const bar = Math.floor((48 * index) / levels.length);
    peaks[bar] = Math.max(peaks[bar], level);
  });
  const maximum = Math.max(...peaks);
  return maximum > 0 ? peaks.map((level) => Math.round((100 * level) / maximum)) : [];
}
