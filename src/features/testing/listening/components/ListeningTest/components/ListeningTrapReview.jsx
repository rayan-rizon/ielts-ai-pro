import React, { useEffect, useId, useRef, useState } from 'react';
import { Headphones, Pause, Play } from 'lucide-react';
import { NUM, TILE, TITLE } from '@/features/dashboard/components/primitives';

import {
  CAMBRIDGE_21_TEST_1_ID,
  cambridge21Test1Evidence,
} from '../utils/cambridge21Test1Evidence';

function formatClipTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function formatMatchingOption(value, options) {
  if (!options || !/^[A-Z]$/i.test(value)) return value;
  const text = options[value.toUpperCase().charCodeAt(0) - 65];
  return text ? `${value.toUpperCase()}. ${text}` : value;
}

function getScoredItems(question, answerMap) {
  const start = question._displayStartNumber;
  const end = question._displayEndNumber ?? start;
  return Object.values(answerMap ?? {})
    .filter((result) => {
      const number = Number(result.questionNumber);
      return (
        number >= start && number <= end && result.correctAnswer && result.correctAnswer !== '—'
      );
    })
    .sort((left, right) => Number(left.questionNumber) - Number(right.questionNumber));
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
  testId,
  audioUrl,
  audioPlayerRef,
  question,
  correctAnswersMap,
  onEvidenceReplay,
}) {
  if (testId !== CAMBRIDGE_21_TEST_1_ID || !audioUrl) return null;
  const options = question.matching_features?.options;
  return getScoredItems(question, correctAnswersMap).map((result) => {
    const number = Number(result.questionNumber);
    const entry = cambridge21Test1Evidence[number];
    if (!entry) return null;
    return (
      <ReviewDisclosure
        key={number}
        number={number}
        prompt={entry.prompt ?? question.question_text}
        onEvidenceReplay={onEvidenceReplay}
        result={{
          ...result,
          userAnswer: formatMatchingOption(result.userAnswer, options),
          correctAnswer: formatMatchingOption(result.correctAnswer, options),
        }}
        entry={entry}
        audioUrl={audioUrl}
        audioPlayerRef={audioPlayerRef}
      />
    );
  });
}

function getOwnEvidence(values, key) {
  return values ? Object.getOwnPropertyDescriptor(values, key)?.value : undefined;
}

function ReviewDisclosure({
  number,
  prompt,
  result,
  entry,
  audioUrl,
  audioPlayerRef,
  onEvidenceReplay,
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const response = String(result.userAnswer ?? '').trim();
  const normalized = response.toLowerCase().replace(/^[a-z]\.\s+/i, '');
  const explanation = result.isCorrect ? null : getOwnEvidence(entry.traps, normalized);
  const trapPhrase = getOwnEvidence(entry.trapAlternatives, normalized) ?? entry.trapPhrase;
  const replayEntry = { ...entry, trapPhrase };
  const label = explanation ? 'Listening trap' : 'Answer evidence';
  const title = `${label} for Question ${number}`;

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
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className={TITLE}>Your answer</dt>
              <dd>{response || 'Unanswered'}</dd>
            </div>
            <div>
              <dt className={TITLE}>Correct answer</dt>
              <dd>{result.correctAnswer}</dd>
            </div>
          </dl>
          <EvidencePhrases trap={trapPhrase} answer={entry.answerPhrase} />
          {explanation && <p className="text-sm leading-relaxed">{explanation}</p>}
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {entry.evidence}
          </p>
          <EvidenceAudio
            audioUrl={audioUrl}
            entry={replayEntry}
            audioPlayerRef={audioPlayerRef}
            onEvidenceReplay={onEvidenceReplay}
            number={number}
          />
        </section>
      )}
    </div>
  );
}

function EvidencePhrases({ trap, answer }) {
  return (
    <dl className="grid gap-2 text-sm">
      {trap && (
        <div>
          <dt className={TITLE}>Listen for the trap</dt>
          <dd>
            <mark className="rounded-sm bg-amber-100 px-1 font-semibold text-amber-950 underline decoration-2 underline-offset-2 dark:bg-amber-500/20 dark:text-amber-200">
              {trap}
            </mark>
          </dd>
        </div>
      )}
      <div>
        <dt className={TITLE}>Answer cue</dt>
        <dd>
          <mark className="rounded-sm bg-emerald-100 px-1 font-semibold text-emerald-950 dark:bg-emerald-500/20 dark:text-emerald-200">
            {answer}
          </mark>
        </dd>
      </div>
    </dl>
  );
}
