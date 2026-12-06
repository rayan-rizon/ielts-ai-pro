import React, { useEffect, useRef } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { ReiconPlay } from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import { firstName } from '../utils/avatar';
import MemberAvatar from './MemberAvatar';
import ParticipantCard from './ParticipantCard';
import { EASE_OUT, SWAP, rise } from './pairedTheme';

/** Delay before the host's browser starts the test, so a last-second "not ready" still lands. */
const AUTO_START_MS = 1500;
const RING = 2 * Math.PI * 118;

function lobbyCopy({ partnerName, mineReady, partnerReady, isHost, partnerOnline }) {
  if (mineReady && partnerReady) {
    if (isHost || partnerOnline)
      return ['Starting…', 'Get comfortable. The test opens in a moment.'];
    return ['Both ready', `Waiting for ${partnerName} to come back online.`];
  }
  if (mineReady) return [`Waiting for ${partnerName}`, 'It starts the moment they are ready.'];
  if (partnerReady) return [`${partnerName} is ready`, 'Start when you are.'];
  return [`${partnerName} is here`, 'Getting you both ready…'];
}

/**
 * Students are marked ready on arrival (Listening loads its audio first), so
 * nobody has to press a button. Choosing "Not ready yet" turns this off.
 */
function useAutoReady(mineReady, ready, optedOut) {
  const tried = useRef(false);
  useEffect(() => {
    if (mineReady) return;
    if (tried.current) return;
    if (optedOut.current) return;
    tried.current = true;
    ready(true);
  }, [mineReady, ready, optedOut]);
}

/** Only the host may start; their browser does it as soon as both are ready. */
function useAutoStart(isHost, bothReady, run) {
  const startRequested = useRef(false);
  useEffect(() => {
    if (!isHost || !bothReady) {
      startRequested.current = false;
      return undefined;
    }
    if (startRequested.current) return undefined;
    const timer = setTimeout(() => {
      startRequested.current = true;
      run('start');
    }, AUTO_START_MS);
    return () => clearTimeout(timer);
  }, [isHost, bothReady, run]);
}

function ReadyRing({ mine, partner, readyCount, starting }) {
  return (
    <div className="relative mx-auto my-5 aspect-square w-full max-w-[220px]">
      <svg viewBox="0 0 260 260" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle
          cx="130"
          cy="130"
          r="118"
          fill="none"
          strokeWidth="10"
          className="stroke-[#eceaf6] dark:stroke-white/[0.07]"
        />
        <circle
          cx="130"
          cy="130"
          r="118"
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - readyCount / 2)}
          className="stroke-[#5a63df] transition-[stroke-dashoffset] duration-500 ease-smooth-out dark:stroke-[#8f97ff]"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <div className={cn('flex', starting && 'paired-breathe')}>
          <MemberAvatar member={mine} isMine size="xl" ring />
          <m.span
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            className="-ml-3"
          >
            <MemberAvatar member={partner} size="xl" ring />
          </m.span>
        </div>
        <span
          role="status"
          className="inline-flex h-6 items-center rounded-full bg-[#f4f3fb] px-2.5 text-xs font-bold text-slate-600 dark:bg-white/[0.07] dark:text-slate-300"
        >
          <span className="mr-1 font-mono tabular-nums">{readyCount}</span> of 2 ready
        </span>
      </div>
    </div>
  );
}

function LobbyActions({ mineReady, bothReady, isHost, busy, onReady, onNotReady, run }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
      {mineReady ? (
        <Button
          variant="outline"
          disabled={busy}
          onClick={onNotReady}
          className="h-10 rounded-xl border-[#e4e2f0] px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.97] dark:border-white/10"
        >
          Not ready yet
        </Button>
      ) : (
        <Button
          disabled={busy}
          onClick={onReady}
          className="h-10 min-w-[140px] rounded-xl bg-[#5a63df] px-5 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-[#4a52c9] active:scale-[0.97]"
        >
          {busy ? 'Loading…' : 'I’m ready'}
        </Button>
      )}
      {isHost && bothReady && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => run('start')}
          className="h-10 gap-2 rounded-xl border-[#e4e2f0] px-4 text-sm font-semibold transition-transform duration-150 active:scale-[0.97] dark:border-white/10"
        >
          <ReiconPlay className="h-3.5 w-3.5" aria-hidden="true" /> Start now
        </Button>
      )}
      <Button
        variant="ghost"
        disabled={busy}
        onClick={() => run('leave')}
        className="h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 dark:text-slate-300"
      >
        Leave
      </Button>
    </div>
  );
}

export default function LobbyStage({ room, mine, partner, busy, ready, run, onlineCount }) {
  const isHost = room.host_id === room.actor_id;
  const partnerName = firstName(partner, 'Your friend');
  const mineReady = Boolean(mine?.ready);
  const partnerReady = Boolean(partner?.ready);
  const bothReady = mineReady && partnerReady;
  const partnerOnline = onlineCount >= 2;
  const optedOut = useRef(false);
  const [title, sub] = lobbyCopy({ partnerName, mineReady, partnerReady, isHost, partnerOnline });
  useAutoReady(mineReady, ready, optedOut);
  useAutoStart(isHost, bothReady, run);

  const notReady = () => {
    optedOut.current = true;
    ready(false);
  };

  return (
    <m.section
      {...rise(0)}
      className={cn(PANEL, 'mx-auto w-full max-w-xl px-5 pb-6 pt-8 text-center sm:px-8')}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <m.h2
          key={title}
          {...SWAP}
          className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px] dark:text-white"
        >
          {title}
        </m.h2>
      </AnimatePresence>
      <p className="mt-1.5 text-[15px] text-slate-600 dark:text-slate-300">{sub}</p>

      <ReadyRing
        mine={mine}
        partner={partner}
        readyCount={Number(mineReady) + Number(partnerReady)}
        starting={bothReady}
      />

      <div className="grid gap-2.5 text-left sm:grid-cols-2">
        <ParticipantCard member={mine} isMine roomState="lobby" online />
        <ParticipantCard member={partner} roomState="lobby" online={partnerOnline} />
      </div>

      <LobbyActions
        mineReady={mineReady}
        bothReady={bothReady}
        isHost={isHost}
        busy={busy}
        onReady={() => ready(true)}
        onNotReady={notReady}
        run={run}
      />
    </m.section>
  );
}
