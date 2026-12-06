import React, { useCallback, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { ReiconAlertCircle } from '@/components/ui/reicon';
import { preloadListeningAudios } from './utils/audioPreloader';
import { invitationPath } from './pairedApi';
import PairedRoomHeader from './components/PairedRoomHeader';
import InviteStage from './components/InviteStage';
import LobbyStage from './components/LobbyStage';
import WaitingStage from './components/WaitingStage';
import ResultsStage from './components/ResultsStage';
import { EASE_OUT } from './components/pairedTheme';
import './components/paired.css';

export { default as RoomLoading } from './components/RoomLoading';

function stageFor(room, mine) {
  if (room.state === 'complete') return 'results';
  if (room.state === 'grading' || mine?.submitted_at) return 'waiting';
  if (room.state === 'lobby' && room.members.length < 2) return 'invite';
  return 'lobby';
}

export default function PairedRoomView({ room, act, error, onlineCount = 0 }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const mine = room.members.find((member) => member.user_id === room.actor_id) || room.members[0];
  const partner = room.members.find((member) => member.user_id !== room.actor_id);
  const stage = stageFor(room, mine);
  const isHost = room.host_id === room.actor_id;
  const message = error || (stage !== 'results' ? notice : '');

  const run = useCallback(
    async (action, data = {}) => {
      setBusy(true);
      setNotice('');
      try {
        await act(action, data);
      } catch (e) {
        setNotice(e.message);
      } finally {
        setBusy(false);
      }
    },
    [act]
  );

  const ready = useCallback(
    async (next) => {
      const target = typeof next === 'boolean' ? next : !mine?.ready;
      setBusy(true);
      setNotice('');
      try {
        if (room.test_type === 'listening' && target && Array.isArray(room.audio_sources)) {
          await preloadListeningAudios(room.audio_sources);
        }
        await act('ready', { ready: target });
      } catch (e) {
        setNotice(e.message);
      } finally {
        setBusy(false);
      }
    },
    [act, mine?.ready, room.audio_sources, room.test_type]
  );

  let body = null;
  if (stage === 'invite') {
    body =
      isHost && invitationPath(room) ? (
        <InviteStage room={room} mine={mine} busy={busy} run={run} />
      ) : null;
  } else if (stage === 'lobby' && partner) {
    body = (
      <LobbyStage
        room={room}
        mine={mine}
        partner={partner}
        busy={busy}
        ready={ready}
        run={run}
        onlineCount={onlineCount}
      />
    );
  } else if (stage === 'waiting') {
    body = <WaitingStage room={room} mine={mine} partner={partner} onlineCount={onlineCount} />;
  } else if (stage === 'results') {
    body = <ResultsStage room={room} mine={mine} partner={partner} />;
  }
  if (!body) {
    body = (
      <section className="rounded-[14px] border border-[#e4e2f0] bg-white p-6 text-center dark:border-white/[0.07] dark:bg-[#141319]">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          The other seat is empty
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Your friend has left this room. Leave it to start a new one from the test page.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => run('leave')}
          className="mt-4 h-10 rounded-xl bg-[#5a63df] px-5 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4a52c9] active:scale-[0.97] disabled:opacity-60"
        >
          Leave room
        </button>
      </section>
    );
  }

  return (
    <main className="min-h-full w-full bg-[#f4f3fb] px-3 py-4 sm:px-6 sm:py-6 dark:bg-[#08080a]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <PairedRoomHeader room={room} onlineCount={onlineCount} />

        <AnimatePresence initial={false}>
          {message && (
            <m.div
              key="notice"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="flex items-start gap-2.5 rounded-xl border border-[rgb(var(--signal-warn)/0.3)] bg-[rgb(var(--signal-warn)/0.08)] px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100"
            >
              <ReiconAlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--signal-warn))]"
                aria-hidden="true"
              />
              {message}
            </m.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={stage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            {body}
          </m.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
