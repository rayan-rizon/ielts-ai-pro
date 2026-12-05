import React, { useEffect, useId, useRef, useState } from 'react';
import { Headphones, Pause, Play } from 'lucide-react';
import { NUM, TILE, TITLE } from '@/features/dashboard/components/primitives';
import { formatReviewAnswer, getReviewPrompt, getScoredItems } from '../utils/listeningReviewItems';

function formatClipTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

async function playEvidenceAudio(audio, evidence, onEvidenceReplay) {
  onEvidenceReplay?.(evidence, audio);
  audio.currentTime = evidence.clip[0];
  await audio.play();
}

function pauseAtClipEnd(audio, end) {
  if (audio.currentTime >= end) audio.pause();
}

function EvidenceAudio({ audioUrl, entry, audioPlayerRef, onEvidenceReplay, number }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [start, end] = entry.clip;
  const [PlaybackIcon, playbackLabel] = playing
    ? [Pause, 'Pause audio evidence']
    : [Play, 'Play audio evidence'];

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio?.paused === false) audio.pause();
    };
  }, []);

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    audioPlayerRef?.current?.pause();
    setFailed(false);
    playEvidenceAudio(audio, { ...entry, number }, onEvidenceReplay).catch((error) =>
      setFailed(error.name !== 'AbortError')
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <audio
        ref={audioRef}
        src={`${audioUrl}#t=${start},${end}`}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setFailed(true)}
        onTimeUpdate={(event) => pauseAtClipEnd(event.currentTarget, end)}
      />
      <button
        type="button"
        onClick={togglePlayback}
        className="inline-flex items-center gap-2 rounded-md bg-[#5a63df] px-3 py-2 text-xs font-bold text-white hover:bg-[#4953c6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]"
      >
        <PlaybackIcon size={14} aria-hidden="true" />
        {playbackLabel}
      </button>
      <span className={`${NUM} text-xs text-slate-600 dark:text-slate-300`}>
        {formatClipTime(start)}–{formatClipTime(end)}
      </span>
      {failed && (
        <span role="status" className="text-xs">
          Audio unavailable. Try playing it again.
        </span>
      )}
    </div>
  );
}

export default function ListeningTrapReview({
  evidence,
  audioUrl,
  audioPlayerRef,
  question,
  correctAnswersMap,
  onEvidenceReplay,
}) {
  if (!evidence || !audioUrl) return null;
  return getScoredItems(question, correctAnswersMap).map((result) => {
    const number = Number(result.questionNumber);
    const entry = evidence[number];
    if (!entry?.trapPhrase) return null;
    return (
      <ReviewDisclosure
        key={number}
        number={number}
        prompt={entry.prompt ?? getReviewPrompt(question, number)}
        onEvidenceReplay={onEvidenceReplay}
        correctAnswer={formatReviewAnswer(result.correctAnswer, question)}
        entry={entry}
        audioUrl={audioUrl}
        audioPlayerRef={audioPlayerRef}
      />
    );
  });
}

function ReviewDisclosure({
  number,
  prompt,
  correctAnswer,
  entry,
  audioUrl,
  audioPlayerRef,
  onEvidenceReplay,
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const title = `Listening trap for Question ${number}`;

  return (
    <div className="mb-2.5 mt-1">
      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-9 items-center gap-2 rounded-md px-2 text-xs font-bold text-[#454cba] hover:bg-[#5a63df]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df] dark:text-[#adb3ff]"
      >
        <Headphones size={15} aria-hidden="true" />
        {title}
      </button>
      {open && (
        <section id={`${id}-panel`} aria-labelledby={id} className={`${TILE} mt-1 space-y-2.5 p-3`}>
          <div className="flex items-start gap-2 border-b border-[#e4e2f0] pb-2 dark:border-white/10">
            <span
              className={`${NUM} rounded-md bg-[#5a63df]/10 px-2 py-1 text-xs font-bold text-[#454cba] dark:text-[#adb3ff]`}
            >
              Q{number}
            </span>
            <h4 className={`${TITLE} py-0.5`}>{prompt}</h4>
          </div>
          <dl className="text-xs">
            <dt className={TITLE}>Correct answer</dt>
            <dd>{correctAnswer}</dd>
          </dl>
          <EvidencePhrases entry={entry} />
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {entry.evidence}
          </p>
          <EvidenceAudio
            audioUrl={audioUrl}
            entry={entry}
            audioPlayerRef={audioPlayerRef}
            onEvidenceReplay={onEvidenceReplay}
            number={number}
          />
        </section>
      )}
    </div>
  );
}

function EvidencePhrases({ entry }) {
  return (
    <dl className="grid gap-2 text-sm">
      <div>
        <dt className={TITLE}>Listen for the trap</dt>
        <dd>
          <mark className="rounded-sm bg-amber-100 px-1 font-semibold text-amber-950 underline decoration-2 underline-offset-2 dark:bg-amber-500/20 dark:text-amber-200">
            {entry.trapPhrase}
          </mark>
        </dd>
      </div>
      <div>
        <dt className={TITLE}>Answer cue</dt>
        <dd>
          <mark className="rounded-sm bg-emerald-100 px-1 font-semibold text-emerald-950 dark:bg-emerald-500/20 dark:text-emerald-200">
            {entry.answerPhrase}
          </mark>
        </dd>
      </div>
    </dl>
  );
}
