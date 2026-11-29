import { useCallback, useEffect, useRef, useState } from 'react';
import { callEdgeFunction } from '@/utils/api';

const EMPTY = { clips: [], state: 'none', expiresAt: null };
const readClips = async (sessionId) => {
  const response = await callEdgeFunction('speaking-audio', { sessionId });
  return Array.isArray(response?.clips) ? response : EMPTY;
};

export function useSpeakingReportAudio(sessionId, enabled) {
  const [recordings, setRecordings] = useState(null);
  const active = useRef(null);
  const sequence = useRef(0);
  const [playing, setPlaying] = useState(null);
  const [problem, setProblem] = useState(null);
  const stop = useCallback(() => {
    sequence.current += 1;
    const current = active.current;
    active.current = null;
    if (!current) return;
    current.onended = null;
    current.onerror = null;
    current.ontimeupdate = null;
    current.pause();
    current.removeAttribute('src');
    current.load();
  }, []);

  useEffect(() => {
    if (!sessionId || !enabled) return undefined;
    let current = true;
    let retry;
    const load = async (allowRetry) => {
      const data = await readClips(sessionId);
      if (!current) return;
      setRecordings({ sessionId, data });
      if (allowRetry && data.pending)
        retry = setTimeout(() => void load(false).catch(() => {}), 2000);
    };
    void load(true).catch(() => {});
    return () => {
      current = false;
      clearTimeout(retry);
      stop();
    };
  }, [sessionId, enabled, stop]);

  const data = enabled && recordings?.sessionId === sessionId ? recordings.data : EMPTY;

  const seek = (turnId, seconds) => {
    if (playing?.turnId !== turnId || !active.current) return;
    active.current.currentTime = seconds;
    setPlaying({ ...playing, seconds });
  };

  const play = async (turnId) => {
    const media = active.current;
    if (media && playing?.turnId === turnId && playing.sessionId === sessionId) {
      if (!media.paused) {
        media.pause();
        setPlaying({ ...playing, paused: true });
      } else {
        try {
          await media.play();
          if (active.current === media) setPlaying({ ...playing, paused: false });
        } catch {
          if (active.current === media)
            setProblem({ turnId, sessionId, text: 'Couldn’t resume the recording. Try again.' });
        }
      }
      return;
    }
    stop();
    setPlaying(null);
    setProblem(null);
    const run = sequence.current;
    const reportProblem = (text) => {
      setPlaying(null);
      setProblem({ turnId, text, sessionId });
    };
    const load = async (clip, mayRetry) => {
      if (run !== sequence.current || !clip?.url) return;
      const media = new Audio();
      if (!media.canPlayType(clip.contentType)) {
        reportProblem('This device can’t play this recording.');
        return;
      }
      active.current = media;
      const fail = async () => {
        if (run !== sequence.current || active.current !== media) return;
        active.current = null;
        media.pause();
        media.removeAttribute('src');
        media.load();
        try {
          if (mayRetry) {
            const fresh = await readClips(sessionId);
            if (run !== sequence.current) return;
            setRecordings({ sessionId, data: fresh });
            const next = fresh.clips?.find((item) => item.turnId === turnId);
            if (next) return await load(next, false);
          }
        } catch {
          // Surface a small error; an explicit play retries again.
        }
        if (run === sequence.current) reportProblem('Couldn’t load the recording. Try again.');
      };
      media.onended = () => {
        if (run !== sequence.current) return;
        stop();
        setPlaying(null);
      };
      media.ontimeupdate = () => {
        if (run === sequence.current)
          setPlaying({ sessionId, turnId, seconds: media.currentTime, paused: media.paused });
      };
      media.onerror = () => void fail();
      media.src = clip.url;
      setPlaying({ sessionId, turnId, seconds: 0 });
      try {
        await media.play();
      } catch {
        await fail();
      }
    };
    await load(
      data.clips.find((clip) => clip.turnId === turnId),
      true
    );
  };

  return {
    ...data,
    loading: Boolean(enabled && sessionId && recordings?.sessionId !== sessionId),
    play,
    seek,
    playing: playing?.sessionId === sessionId ? playing : null,
    problem: problem?.sessionId === sessionId ? problem : null,
  };
}
