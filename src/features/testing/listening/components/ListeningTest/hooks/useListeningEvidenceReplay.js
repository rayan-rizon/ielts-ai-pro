import { useEffect, useMemo, useState } from 'react';
import { useListeningTestStore } from '../../../store/useListeningTestStore';
import { buildSectionReviewEvidence } from '../utils/catalogListeningEvidence';

const selectTestId = (state) => state.testData?.id;

export function useListeningReviewEvidence(isFinished, section) {
  const testId = useListeningTestStore(selectTestId);
  return useMemo(
    () => (isFinished ? buildSectionReviewEvidence(testId, section) : null),
    [testId, section, isFinished]
  );
}

function followReplayClock(audio) {
  if (!audio) return undefined;
  const followPlayback = () => useListeningTestStore.getState().setAudioTime(audio.currentTime);
  audio.addEventListener('timeupdate', followPlayback);
  return () => {
    audio.removeEventListener('timeupdate', followPlayback);
    if (!audio.paused) audio.pause();
  };
}

function openAudioscriptAt(time) {
  const store = useListeningTestStore.getState();
  if (!store.showTranscript) store.toggleTranscript();
  store.setAudioTime(time);
}

export function useListeningEvidenceReplay({ audioUrl, isMobile, setLeftPanelWidth, isFinished }) {
  const [selection, setSelection] = useState(null);
  const replay = isFinished && selection?.audioUrl === audioUrl ? selection : null;
  const audio = replay?.audio;

  useEffect(() => followReplayClock(audio), [audio]);

  function onEvidenceReplay(evidence, media) {
    openAudioscriptAt(evidence.clip[0]);
    setSelection({ ...evidence, audio: media, audioUrl });
    if (isMobile) setLeftPanelWidth(100);
  }

  function onPlayCapture(event) {
    if (audio && event.target !== audio) {
      audio.pause();
      setSelection(null);
    }
  }

  return { replay, onEvidenceReplay, onPlayCapture };
}
