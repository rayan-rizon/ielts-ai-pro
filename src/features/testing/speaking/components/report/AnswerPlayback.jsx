import React from 'react';
import { Pause, Play } from 'lucide-react';
import { MUTED, NUM } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';

const time = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

function Waveform({ peaks, progress }) {
  const filled = Math.round(progress * peaks.length);
  return (
    <span
      className="pointer-events-none absolute inset-0 flex items-center gap-[2px]"
      aria-hidden="true"
    >
      {peaks.map((peak, index) => (
        <span
          key={index}
          className={cn(
            'min-w-[2px] flex-1 rounded-full transition-colors duration-150',
            index < filled ? 'bg-[#5a63df] dark:bg-[#8f97ff]' : 'bg-[#5a63df]/25 dark:bg-white/20'
          )}
          style={{ height: `${Math.max(14, peak)}%` }}
        />
      ))}
    </span>
  );
}

export function AnswerPlaybackSkeleton() {
  return (
    <div
      className="mb-3 flex h-[50px] items-center gap-3 rounded-full border border-[#e4e2f0] bg-white/80 py-1.5 pl-1.5 pr-4 dark:border-white/10 dark:bg-white/[0.03]"
      aria-hidden="true"
    >
      <span className="size-9 shrink-0 animate-pulse rounded-full bg-[#5a63df]/20 dark:bg-[#8f97ff]/20" />
      <span className="h-1.5 min-w-0 flex-1 animate-pulse rounded-full bg-[#e4e2f0] dark:bg-white/10" />
      <span className="h-3 w-12 shrink-0 animate-pulse rounded bg-[#e4e2f0] dark:bg-white/10" />
    </div>
  );
}

export function AnswerPlayback({ clip, audio }) {
  const current = audio.playing?.turnId === clip.turnId;
  const seconds = current ? audio.playing.seconds : 0;
  const duration = Math.max(0.1, clip.durationMs / 1000);
  const playing = current && !audio.playing.paused;
  const Icon = playing ? Pause : Play;
  const progress = Math.min(1, seconds / duration);
  const hasPeaks = clip.peaks?.length === 48;
  return (
    <div className="mb-3">
      <div className="flex items-center gap-3 rounded-full border border-[#e4e2f0] bg-white py-1.5 pl-1.5 pr-4 dark:border-white/10 dark:bg-white/[0.04]">
        <button
          type="button"
          aria-label={playing ? 'Pause recording' : 'Play my answer'}
          onClick={() => void audio.play(clip.turnId)}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-[#5a63df] text-white transition-[background-color,scale] duration-150 hover:bg-[#4b53c9] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2"
        >
          <Icon size={15} className={playing ? '' : 'translate-x-px'} aria-hidden="true" />
        </button>
        <div className="relative h-8 min-w-0 flex-1">
          {hasPeaks ? (
            <Waveform peaks={clip.peaks} progress={progress} />
          ) : (
            <span
              className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[#5a63df]/20"
              aria-hidden="true"
            >
              <span
                className="block h-full rounded-full bg-[#5a63df]"
                style={{ width: `${progress * 100}%` }}
              />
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
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
        <span className={cn(NUM, MUTED, 'shrink-0 text-[11.5px] tabular-nums')}>
          {time(seconds)} <span aria-hidden="true">/</span> {time(duration)}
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
