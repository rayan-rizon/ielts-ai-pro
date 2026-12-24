import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO, NUM, WELL } from '@/features/dashboard/components/primitives.jsx';
import { getTrapExcerpt } from '../../utils/listeningTraps';
import { markEvidence } from './evidenceMarks';
import { STATUS_TEXT, formatClipTime } from './trapStatus';

const LABEL = cn(MICRO, 'text-slate-500 dark:text-slate-400');

function startClip(audio, { trap, audioPlayerRef, onEvidenceReplay, onFail }) {
  audioPlayerRef?.current?.pause?.();
  onEvidenceReplay?.(trap, audio);
  audio.currentTime = trap.clip[0];
  Promise.resolve(audio.play()).catch((error) => onFail(error?.name !== 'AbortError'));
}

function stopWhenPlaying(audio) {
  if (audio?.paused === false) audio.pause();
}

/**
 * Plays only the trap clip on its own media element, so the main player keeps
 * its place. Each new pick (playToken) restarts the clip.
 */
function useTrapClip({ trap, playToken, audioPlayerRef, onEvidenceReplay }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  const play = () => {
    if (!audioRef.current) return;
    setFailed(false);
    startClip(audioRef.current, { trap, audioPlayerRef, onEvidenceReplay, onFail: setFailed });
  };

  const toggle = () => {
    if (audioRef.current?.paused === false) audioRef.current.pause();
    else play();
  };

  useEffect(() => {
    if (playToken > 0) play();
    // Restart only when the learner picks a trap, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playToken, trap.number]);

  useEffect(() => {
    const audio = audioRef.current;
    return () => stopWhenPlaying(audio);
  }, []);

  return { audioRef, playing, setPlaying, failed, setFailed, toggle };
}

function ClipAudio({ clip, trap }) {
  const end = trap.clip[1];
  return (
    <audio
      ref={clip.audioRef}
      src={`${trap.audioUrl}#t=${trap.clip[0]},${end}`}
      preload="none"
      onPlay={() => clip.setPlaying(true)}
      onPause={() => clip.setPlaying(false)}
      onEnded={() => clip.setPlaying(false)}
      onError={() => clip.setFailed(true)}
      onTimeUpdate={(event) => {
        if (event.currentTarget.currentTime >= end) event.currentTarget.pause();
      }}
    />
  );
}

function PlayButton({ clip, trap, large }) {
  const Icon = clip.playing ? Pause : Play;
  return (
    <button
      type="button"
      onClick={clip.toggle}
      className={cn(
        'flex min-h-10 w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-lg bg-[#5a63df] px-3 font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4953c6] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]',
        large ? 'py-2.5 text-sm' : 'py-2 text-[13px]'
      )}
    >
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon size={14} className="shrink-0" aria-hidden="true" />
        {clip.playing ? (
          'Pause'
        ) : (
          <>
            Play<span className="hidden @[15rem]:inline"> this moment</span>
          </>
        )}
      </span>
      <span className={cn(NUM, 'whitespace-nowrap font-normal opacity-80')}>
        {formatClipTime(trap.clip[0])}
      </span>
    </button>
  );
}

function AnswerTile({ label, children, className }) {
  return (
    <div className={cn('min-w-0 rounded-lg px-2.5 py-2 @[17rem]:px-3', className)}>
      <p className={LABEL}>{label}</p>
      <div className="mt-0.5 font-bold leading-snug [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

function YourAnswer({ trap, size }) {
  if (trap.status === 'skipped') {
    return <span className="text-xs font-medium italic text-slate-500">Not answered</span>;
  }
  const struck = trap.status === 'fell' && 'line-through decoration-2';
  return <span className={cn(size, STATUS_TEXT[trap.status], struck)}>{trap.userAnswer}</span>;
}

function Answers({ trap, large }) {
  const size = large ? 'text-[17px]' : 'text-sm';
  const yoursTone = trap.status === 'fell' ? 'bg-[rgb(var(--signal-fault)/0.07)]' : WELL;
  return (
    <div className="grid gap-2 @[17rem]:grid-cols-2">
      <AnswerTile label="You wrote" className={yoursTone}>
        <YourAnswer trap={trap} size={size} />
      </AnswerTile>
      <AnswerTile label="Answer" className="bg-[rgb(var(--signal-ok)/0.08)]">
        <span className={cn(size, STATUS_TEXT.avoided)}>{trap.correctAnswer}</span>
      </AnswerTile>
    </div>
  );
}

function HeardLine({ trap, large }) {
  const excerpt = getTrapExcerpt(trap.srtContent, trap.clip, trap);
  if (!excerpt) return null;
  return (
    <div>
      <p className={cn(LABEL, 'mb-1.5')}>What you heard</p>
      <p
        className={cn(
          WELL,
          'rounded-lg p-3 leading-[1.75] text-slate-800 dark:text-slate-100',
          large ? 'text-base' : 'text-[14px]'
        )}
      >
        {markEvidence(excerpt, trap)}
      </p>
    </div>
  );
}

/**
 * The trap explained in four reads: what you wrote, the answer, the line you
 * heard with the trap and the answer marked, and one line on why.
 */
export default function TrapCard({ trap, playToken, audioPlayerRef, onEvidenceReplay, large }) {
  const clip = useTrapClip({ trap, playToken, audioPlayerRef, onEvidenceReplay });

  return (
    <div className="@container space-y-3">
      <Answers trap={trap} large={large} />
      <HeardLine trap={trap} large={large} />
      <ClipAudio clip={clip} trap={trap} />
      <PlayButton clip={clip} trap={trap} large={large} />
      {clip.failed && (
        <p role="status" className="text-xs text-[rgb(var(--signal-fault))]">
          Audio unavailable. Try playing it again.
        </p>
      )}
      {trap.evidence && (
        <p className="rounded-lg border border-[#5a63df]/20 bg-[#5a63df]/[0.05] px-3 py-2 text-[13px] leading-snug text-slate-700 dark:text-slate-200">
          {trap.evidence}
        </p>
      )}
    </div>
  );
}
