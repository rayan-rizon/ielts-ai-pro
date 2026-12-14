import { usePairedAudio } from '@/features/testing/paired/usePairedAudio';
import React, { useState, useEffect, useRef, useCallback, useImperativeHandle } from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { AlertCircle, Gauge, Play, Pause, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { NUM, PANEL, WELL } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';

const PLAYBACK_RATES = [
  { value: '0.75', label: '0.75x' },
  { value: '1', label: '1.0x' },
  { value: '1.25', label: '1.25x' },
  { value: '1.5', label: '1.5x' },
  { value: '2', label: '2.0x' },
];

/**
 * Format raw seconds into MM:SS string display.
 * @param {number} time - Time in seconds
 * @returns {string} Formatted time string
 */
function formatTime(time) {
  if (isNaN(time)) return '00:00';
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Validates if the duration is a finite positive number.
 * @param {number|undefined} duration
 * @returns {boolean}
 */
function isValidPositiveDuration(duration) {
  return Number.isFinite(duration) && duration > 0;
}

/**
 * Stores callback props in refs to prevent unnecessary effect dependency re-runs.
 */
function useCallbackRefs(onTimeUpdate, onDurationChange, onEnded) {
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onDurationChangeRef = useRef(onDurationChange);
  const onEndedRef = useRef(onEnded);

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTimeUpdate]);

  useEffect(() => {
    onDurationChangeRef.current = onDurationChange;
  }, [onDurationChange]);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  return { onTimeUpdateRef, onDurationChangeRef, onEndedRef };
}

/**
 * Attaches audio element event listeners.
 */
function useAudioEventListeners({
  audioRef,
  onTimeUpdateRef,
  onDurationChangeRef,
  onEndedRef,
  setIsPlaying,
  setCurrentTime,
  setDuration,
  src,
}) {
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => {
      const t = audio.currentTime;
      setCurrentTime(t);
      onTimeUpdateRef.current?.(t);
    };

    const updateDuration = () => {
      const d = audio.duration;
      if (!isNaN(d)) {
        setDuration(d);
        onDurationChangeRef.current?.(d);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      onEndedRef.current?.();
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
    };
  }, [
    src,
    audioRef,
    onTimeUpdateRef,
    onDurationChangeRef,
    onEndedRef,
    setCurrentTime,
    setDuration,
    setIsPlaying,
  ]);
}

/**
 * Handles audio playback synchronization and duration notifications.
 */
function useAudioSyncEffects({
  audioRef,
  src,
  isAwaitingStart,
  examReview,
  setCurrentTime,
  setDuration,
  setIsPlaying,
  setAudioError,
  onDurationChangeRef,
}) {
  // Reset state when source changes
  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setAudioError(null);
    audioRef.current?.load();
  }, [src, audioRef, setCurrentTime, setDuration, setIsPlaying, setAudioError]);

  // Pause playback when exam review mode or awaiting start triggers
  useEffect(() => {
    if (examReview || isAwaitingStart) {
      audioRef.current?.pause();
      setIsPlaying(false);
    }
  }, [examReview, isAwaitingStart, audioRef, setIsPlaying]);

  // Notify on duration change once valid
  useEffect(() => {
    const d = audioRef.current?.duration;
    if (!isAwaitingStart && isValidPositiveDuration(d)) {
      onDurationChangeRef.current?.(d);
    }
  }, [isAwaitingStart, src, audioRef, onDurationChangeRef]);
}

/**
 * Exposes imperative controls through forwarded ref.
 */
function useAudioImperativeHandle({
  ref,
  audioRef,
  playAudio,
  setIsPlaying,
  setCurrentTime,
  onTimeUpdateRef,
}) {
  useImperativeHandle(
    ref,
    () => ({
      seek: (time) => {
        if (audioRef.current) {
          audioRef.current.currentTime = time;
          setCurrentTime(time);
          onTimeUpdateRef.current?.(time);
        }
      },
      play: () => {
        void playAudio();
      },
      pause: () => {
        if (audioRef.current) {
          audioRef.current.pause();
          setIsPlaying(false);
        }
      },
      getCurrentTime: () => audioRef.current?.currentTime || 0,
    }),
    [playAudio, audioRef, setCurrentTime, setIsPlaying, onTimeUpdateRef]
  );
}

/**
 * Manages error logging, recovery, and retry actions.
 */
function useAudioErrorRecovery(audioRef, setIsPlaying, setAudioError) {
  const setPlaybackFailure = useCallback(
    (error) => {
      if (error?.name === 'AbortError') return;
      setIsPlaying(false);
      setAudioError('Audio could not be played. Please try again.');
    },
    [setIsPlaying, setAudioError]
  );

  const handleAudioError = useCallback(() => {
    setPlaybackFailure(new Error('The audio element could not load its source.'));
  }, [setPlaybackFailure]);

  const retryAudio = useCallback(() => {
    setAudioError(null);
    audioRef.current?.load();
  }, [audioRef, setAudioError]);

  return {
    setPlaybackFailure,
    handleAudioError,
    retryAudio,
  };
}

/**
 * Manages transport actions (play, pause, toggle).
 */
function useAudioTransportControls({
  audioRef,
  isAwaitingStart,
  setIsPlaying,
  setAudioError,
  setPlaybackFailure,
}) {
  const playAudio = useCallback(async () => {
    if (isAwaitingStart || !audioRef.current) return false;

    try {
      await audioRef.current.play();
      setAudioError(null);
      setIsPlaying(true);
      return true;
    } catch (error) {
      setPlaybackFailure(error);
      return false;
    }
  }, [isAwaitingStart, setPlaybackFailure, audioRef, setAudioError, setIsPlaying]);

  const togglePlay = useCallback(() => {
    if (isAwaitingStart || !audioRef.current) return;
    if (audioRef.current.paused) {
      void playAudio();
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, [isAwaitingStart, playAudio, audioRef, setIsPlaying]);

  return {
    playAudio,
    togglePlay,
  };
}

/**
 * Manages seeking, skipping, volume, and playback rate changes.
 */
function useAudioSeekControls({
  audioRef,
  duration,
  setCurrentTime,
  onTimeUpdateRef,
  setPlaybackRate,
  setVolume,
}) {
  const handleSeek = useCallback(
    (value) => {
      if (!audioRef.current) return;
      const time = value[0];
      audioRef.current.currentTime = time;
      setCurrentTime(time);
      onTimeUpdateRef.current?.(time);
    },
    [audioRef, setCurrentTime, onTimeUpdateRef]
  );

  const skipTime = useCallback(
    (seconds) => {
      if (!audioRef.current) return;
      const newTime = Math.min(Math.max(audioRef.current.currentTime + seconds, 0), duration);
      audioRef.current.currentTime = newTime;
      onTimeUpdateRef.current?.(newTime);
    },
    [duration, audioRef, onTimeUpdateRef]
  );

  const handlePlaybackRateChange = useCallback(
    (rate) => {
      setPlaybackRate(rate);
      if (audioRef.current) {
        audioRef.current.playbackRate = rate;
      }
    },
    [audioRef, setPlaybackRate]
  );

  const handleVolumeChange = useCallback(
    (nextVolume) => {
      setVolume(nextVolume);
      if (audioRef.current) {
        audioRef.current.volume = nextVolume;
      }
    },
    [audioRef, setVolume]
  );

  return {
    handleSeek,
    skipTime,
    handlePlaybackRateChange,
    handleVolumeChange,
  };
}

/**
 * Custom hook to isolate audio player state, synchronization effects, and media events.
 */
function useAudioPlayerState({
  src,
  onDurationChange,
  onTimeUpdate,
  onEnded,
  isAwaitingStart,
  examReview,
  audioRef,
  ref,
}) {
  const pairedAudio = usePairedAudio(audioRef, src);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [audioError, setAudioError] = useState(null);

  const { onTimeUpdateRef, onDurationChangeRef, onEndedRef } = useCallbackRefs(
    onTimeUpdate,
    onDurationChange,
    onEnded
  );

  const { handleAudioError, retryAudio, setPlaybackFailure } = useAudioErrorRecovery(
    audioRef,
    setIsPlaying,
    setAudioError
  );

  const { playAudio, togglePlay } = useAudioTransportControls({
    audioRef,
    isAwaitingStart,
    setIsPlaying,
    setAudioError,
    setPlaybackFailure,
  });

  const { handleSeek, skipTime, handlePlaybackRateChange, handleVolumeChange } =
    useAudioSeekControls({
      audioRef,
      duration,
      setCurrentTime,
      onTimeUpdateRef,
      setPlaybackRate,
      setVolume,
    });

  useAudioImperativeHandle({
    ref,
    audioRef,
    playAudio,
    setIsPlaying,
    setCurrentTime,
    onTimeUpdateRef,
  });

  useAudioEventListeners({
    audioRef,
    onTimeUpdateRef,
    onDurationChangeRef,
    onEndedRef,
    setIsPlaying,
    setCurrentTime,
    setDuration,
    src,
  });

  useAudioSyncEffects({
    audioRef,
    src,
    isAwaitingStart,
    examReview,
    setCurrentTime,
    setDuration,
    setIsPlaying,
    setAudioError,
    onDurationChangeRef,
  });

  return {
    pairedAudio,
    isPlaying,
    currentTime,
    duration,
    playbackRate,
    volume,
    audioError,
    handleAudioError,
    retryAudio,
    playAudio,
    togglePlay,
    handleSeek,
    skipTime,
    handlePlaybackRateChange,
    handleVolumeChange,
  };
}

/**
 * Status banners for audio errors and paired audio synchronization.
 */
function AudioStatusBanners({ audioError, onRetry, pairedAudio }) {
  return (
    <>
      {audioError && (
        <div
          className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
          role="alert"
        >
          <span className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{audioError}</span>
          </span>
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            Retry audio
          </Button>
        </div>
      )}
      {pairedAudio?.active && (
        <div
          className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300"
          role="status"
        >
          <span>
            Audio follows the shared test timeline.
            {pairedAudio.interrupted && (
              <span> Playback was interrupted; you have rejoined at the current position.</span>
            )}
          </span>
          {pairedAudio.blocked && (
            <Button size="sm" onClick={pairedAudio.enable}>
              Enable shared audio
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function SkipTenIcon({ direction }) {
  const isBack = direction === 'back';

  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
      <path
        d={isBack ? 'M 4.3 9.4 A 8.5 8.5 0 1 0 9.8 4.8' : 'M 19.7 9.4 A 8.5 8.5 0 1 1 14.2 4.8'}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={isBack ? 'M 12.2 2.2 L 9.2 4.8 L 12.2 7.2' : 'M 11.8 2.2 L 14.8 4.8 L 11.8 7.2'}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="12"
        y="16.2"
        textAnchor="middle"
        fill="currentColor"
        fontSize="8.5"
        fontWeight="700"
        letterSpacing="-0.03em"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        10
      </text>
    </svg>
  );
}

function SkipButton({ direction, onClick }) {
  const isBack = direction === 'back';

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onClick}
      className="h-9 w-9 shrink-0 rounded-full text-slate-500 hover:bg-[#5a63df]/10 hover:text-[#5a63df] active:scale-[0.96] dark:text-slate-400 dark:hover:bg-[#8f97ff]/15 dark:hover:text-[#a9afff] transition-[background-color,color,transform] duration-150"
      title={isBack ? 'Back 10s' : 'Forward 10s'}
      aria-label={isBack ? 'Seek backward 10 seconds' : 'Seek forward 10 seconds'}
    >
      <SkipTenIcon direction={direction} />
    </Button>
  );
}

/**
 * Primary play/pause or start controls depending on exam vs practice mode.
 */
function AudioPrimaryControls({
  examMode,
  examReview,
  isPlaying,
  currentTime,
  isAwaitingStart,
  onTogglePlay,
  onPlay,
  onSkip,
}) {
  if (examMode) {
    const canStartAudio = !examReview && !isPlaying;

    if (canStartAudio) {
      return (
        <Button
          type="button"
          disabled={isAwaitingStart}
          onClick={() => {
            if (!isAwaitingStart) void onPlay();
          }}
          className="h-8 rounded-full bg-[#5a63df] px-3.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white whitespace-nowrap hover:bg-[#4a52c9] active:scale-[0.96] transition-[background-color,transform] duration-150"
        >
          {currentTime > 0 ? 'Resume audio' : 'Start audio'}
        </Button>
      );
    }

    return (
      <div className="rounded-full border border-[#5a63df]/20 bg-[#5a63df]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#5a63df] whitespace-nowrap dark:border-[#5a63df]/25 dark:bg-[#5a63df]/15 dark:text-[#a9afff]">
        {examReview ? 'Audio complete' : 'Playing once'}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="icon"
        aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
        className="h-9 w-9 @[440px]:h-10 @[440px]:w-10 shrink-0 rounded-full bg-[#5a63df] text-white hover:bg-[#4a52c9] active:scale-[0.96] transition-[background-color,transform] duration-150 border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#141319]"
        onClick={onTogglePlay}
      >
        <span className="relative flex h-4 w-4 items-center justify-center" aria-hidden="true">
          <Pause
            className={cn(
              'absolute h-4 w-4 fill-current transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
              isPlaying ? 'scale-100 opacity-100 blur-0' : 'scale-50 opacity-0 blur-[2px]'
            )}
          />
          <Play
            className={cn(
              'absolute h-4 w-4 ms-0.5 fill-current transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]',
              isPlaying ? 'scale-50 opacity-0 blur-[2px]' : 'scale-100 opacity-100 blur-0'
            )}
          />
        </span>
      </Button>

      <div className="flex items-center gap-1">
        <SkipButton direction="back" onClick={() => onSkip(-10)} />
        <SkipButton direction="forward" onClick={() => onSkip(10)} />
      </div>
    </div>
  );
}

function RateSelectControl({ value, onChange }) {
  return (
    <Select value={String(value)} onValueChange={(next) => onChange(parseFloat(next))}>
      <SelectTrigger
        aria-label="Audio playback speed"
        className={cn(
          WELL,
          'h-8 w-auto min-w-[78px] gap-1.5 rounded-lg border-[#e4e2f0] px-2.5 py-0 shadow-none hover:border-[#5a63df]/40 hover:bg-[#efedf9] focus:ring-2 focus:ring-[#5a63df]/25 data-[state=open]:border-[#5a63df]/50 dark:border-white/[0.08] dark:hover:border-[#8f97ff]/40 dark:hover:bg-white/10 dark:data-[state=open]:border-[#8f97ff]/50 [&>svg]:h-3.5 [&>svg]:w-3.5'
        )}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Gauge
            className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span
            className={cn(NUM, 'text-xs leading-none font-bold text-slate-700 dark:text-slate-100')}
          >
            <SelectValue />
          </span>
        </div>
      </SelectTrigger>
      <SelectContent
        align="end"
        sideOffset={6}
        className="min-w-[116px] rounded-xl border-[#e4e2f0] bg-white p-1 shadow-md dark:border-white/10 dark:bg-[#17161d]"
      >
        {PLAYBACK_RATES.map((rate) => (
          <SelectItem
            key={rate.value}
            value={rate.value}
            className={cn(
              NUM,
              'cursor-pointer rounded-lg py-1.5 ps-2.5 pe-8 text-xs font-semibold text-slate-700 focus:bg-[#5a63df]/10 focus:text-[#5a63df] dark:text-slate-200 dark:focus:bg-[#8f97ff]/15 dark:focus:text-[#a9afff]'
            )}
          >
            {rate.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Audio progress track rendering either an interactive Slider or a static progressbar.
 */
function AudioProgressTrack({ examMode, currentTime, duration, onSeek }) {
  return (
    <div className="w-full min-w-0 space-y-1 @[440px]:pt-1">
      {examMode ? (
        <div className="flex h-4 w-full items-center">
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6e4f4] dark:bg-white/10"
            role="progressbar"
            aria-label="Audio progress"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, duration)}
            aria-valuenow={currentTime}
          >
            <div
              className="h-full rounded-full bg-[#5a63df] transition-[width] duration-300 dark:bg-[#8f97ff]"
              style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
            />
          </div>
        </div>
      ) : (
        <SliderPrimitive.Root
          value={[currentTime]}
          max={duration || 100}
          step={0.1}
          onValueChange={onSeek}
          aria-label="Audio progress"
          className="group relative flex h-4 w-full touch-none select-none items-center cursor-pointer"
        >
          <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[#e6e4f4] transition-colors duration-150 group-hover:bg-[#dcd9f0] dark:bg-white/10 dark:group-hover:bg-white/15">
            <SliderPrimitive.Range className="absolute h-full rounded-full bg-[#5a63df] dark:bg-[#8f97ff]" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb className="block h-3.5 w-3.5 rounded-full border-2 border-[#5a63df] bg-white shadow-xs transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50 dark:border-[#8f97ff] dark:bg-[#141319] dark:focus-visible:ring-[#8f97ff]/40 dark:focus-visible:ring-offset-[#141319]" />
        </SliderPrimitive.Root>
      )}

      <div className={cn(NUM, 'flex items-center justify-between gap-2 text-[10px] leading-none')}>
        <span className="whitespace-nowrap font-semibold text-slate-600 dark:text-slate-300">
          {formatTime(currentTime)}
        </span>
        <span className="whitespace-nowrap font-medium text-slate-400 dark:text-slate-500">
          {formatTime(duration)}
        </span>
      </div>
    </div>
  );
}

/**
 * Secondary controls: Volume control (exam mode) or playback rate selector (practice mode).
 */
function AudioSecondaryControls({
  examMode,
  volume,
  onVolumeChange,
  playbackRate,
  onPlaybackRateChange,
}) {
  if (!examMode) {
    return <RateSelectControl value={playbackRate} onChange={onPlaybackRateChange} />;
  }

  return (
    <div
      className={cn(
        WELL,
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#e4e2f0] px-2.5 transition-colors hover:border-[#5a63df]/40 dark:border-white/[0.08] dark:hover:border-[#8f97ff]/40'
      )}
    >
      <Volume2
        className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <input
        aria-label="Volume"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volume}
        onChange={(event) => onVolumeChange(Number(event.target.value))}
        className="w-16 @[360px]:w-20 accent-[#5a63df] cursor-pointer"
      />
    </div>
  );
}

/**
 * AudioPlayer - A reusable audio player component for the Listening Test.
 *
 * Features:
 * - Play/Pause controls
 * - 10-second skip forward/backward
 * - Seek slider with time display
 * - Playback rate control (0.75x - 2.0x)
 * - Exam mode support (single-play enforcement, volume slider, non-seekable progress bar)
 *
 * @param {Object} props
 * @param {string} props.src - Audio source URL
 * @param {Function} props.onDurationChange - Callback when duration is known
 * @param {Function} props.onTimeUpdate - Callback for time updates (for transcript sync)
 * @param {Function} props.onEnded - Callback when playback finishes
 * @param {boolean} props.examMode - Whether exam mode constraints are enabled
 * @param {boolean} props.isAwaitingStart - Whether waiting for test start gate
 * @param {boolean} props.examReview - Whether test is in review mode
 */
const AudioPlayer = React.forwardRef(
  (
    {
      src,
      onDurationChange,
      onTimeUpdate,
      onEnded,
      examMode = false,
      isAwaitingStart = false,
      examReview = false,
    },
    ref
  ) => {
    const audioRef = useRef(null);
    const player = useAudioPlayerState({
      src,
      onDurationChange,
      onTimeUpdate,
      onEnded,
      isAwaitingStart,
      examReview,
      audioRef,
      ref,
    });

    return (
      <div
        className={cn(
          PANEL,
          '@container relative w-full min-w-0 p-3 @[440px]:px-3.5 @[440px]:py-3 transition-colors duration-200'
        )}
      >
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-linear-to-r/srgb from-[#5a63df]/4 via-transparent to-[#5a63df]/4 dark:from-[#5a63df]/10 dark:via-transparent dark:to-[#5a63df]/10" />

        <audio ref={audioRef} src={src} preload="metadata" onError={player.handleAudioError} />

        <div className="relative z-10">
          <AudioStatusBanners
            audioError={player.audioError}
            onRetry={player.retryAudio}
            pairedAudio={player.pairedAudio}
          />

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 @[440px]:grid-cols-[auto_minmax(0,1fr)_auto] @[440px]:gap-x-4">
            <div className="col-start-1 row-start-1 min-w-0 justify-self-start">
              <AudioPrimaryControls
                examMode={examMode}
                examReview={examReview}
                isPlaying={player.isPlaying}
                currentTime={player.currentTime}
                isAwaitingStart={isAwaitingStart}
                onTogglePlay={player.togglePlay}
                onPlay={player.playAudio}
                onSkip={player.skipTime}
              />
            </div>

            <div className="col-span-2 row-start-2 min-w-0 @[440px]:col-span-1 @[440px]:col-start-2 @[440px]:row-start-1">
              <AudioProgressTrack
                examMode={examMode}
                currentTime={player.currentTime}
                duration={player.duration}
                onSeek={player.handleSeek}
              />
            </div>

            <div className="col-start-2 row-start-1 shrink-0 justify-self-end @[440px]:col-start-3 @[440px]:row-start-1">
              <AudioSecondaryControls
                examMode={examMode}
                volume={player.volume}
                onVolumeChange={player.handleVolumeChange}
                playbackRate={player.playbackRate}
                onPlaybackRateChange={player.handlePlaybackRateChange}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }
);

AudioPlayer.displayName = 'AudioPlayer';

export default AudioPlayer;
