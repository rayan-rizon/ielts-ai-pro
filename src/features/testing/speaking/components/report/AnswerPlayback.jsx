import React from 'react';
import { Pause, Play } from 'lucide-react';
import { MUTED, NUM, WELL } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';

const time = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export function AnswerPlayback({ clip, audio }) {
  const current = audio.playing?.turnId === clip.turnId;
  const seconds = current ? audio.playing.seconds : 0;
  const duration = clip.durationMs / 1000;
  const playing = current && !audio.playing.paused;
  const Icon = playing ? Pause : Play;
  return (
    <div className="mb-2">
      <div className={cn(WELL, 'flex items-center gap-2 rounded-lg p-2')}>
        <button
          type="button"
          aria-label={playing ? 'Pause recording' : 'Play my answer'}
          onClick={() => void audio.play(clip.turnId)}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-[#5a63df] text-white"
        >
          <Icon size={15} aria-hidden="true" />
        </button>
        <div className="relative min-w-0 flex-1">
          {clip.peaks?.length === 48 && (
            <span
              className="pointer-events-none absolute inset-x-0 top-1/2 flex h-5 -translate-y-1/2 items-center justify-between gap-px"
              aria-hidden="true"
            >
              {clip.peaks.map((peak, index) => (
                <span
                  key={index}
                  className="w-full rounded-sm bg-[#5a63df]/35"
                  style={{ height: `${Math.max(10, peak)}%` }}
                />
              ))}
            </span>
          )}
          <input
            type="range"
            aria-label="Recording playback position"
            min={0}
            max={duration}
            step={0.1}
            disabled={!current}
            value={Math.min(duration, seconds)}
            onChange={(event) => audio.seek(clip.turnId, Number(event.target.value))}
            className="relative w-full accent-[#5a63df]"
          />
        </div>
        <span className={cn(NUM, MUTED, 'text-xs')}>
          {time(seconds)} / {time(duration)}
        </span>
      </div>
      {audio.problem?.turnId === clip.turnId && (
        <p className={cn(MUTED, 'mt-1 text-xs')} role="status">
          {audio.problem.text}
        </p>
      )}
    </div>
  );
}

export function SpeakingRecordingNote({ state, expiresAt }) {
  if (state === 'none') return null;
  const hours = Math.max(1, Math.ceil((Date.parse(expiresAt) - Date.now()) / 3_600_000));
  const remaining =
    hours >= 48 ? `${Math.floor(hours / 24)} days` : `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return (
    <p className={cn(MUTED, 'col-span-12 text-xs')}>
      {state === 'expired'
        ? 'Recordings have been deleted. Free keeps them 24 hours, and Pro and Premium keep them 7 days.'
        : `Recordings are deleted in ${remaining}.`}
    </p>
  );
}
