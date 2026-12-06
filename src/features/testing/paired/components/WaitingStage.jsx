import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { PANEL } from '@/features/dashboard/components/primitives.jsx';
import { ReiconLock } from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import { firstName } from '../utils/avatar';
import MemberAvatar from './MemberAvatar';
import ParticipantCard from './ParticipantCard';
import { rise } from './pairedTheme';

function clock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function useSecondClock(active) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** After you submit: your answers are locked while your friend finishes. */
export default function WaitingStage({ room, mine, partner, onlineCount }) {
  const grading = room.state === 'grading' || Boolean(partner?.submitted_at);
  const partnerName = firstName(partner, 'Your friend');
  const deadline = Date.parse(room.deadline);
  const showClock = !grading && Number.isFinite(deadline);
  const now = useSecondClock(showClock);

  return (
    <m.section
      {...rise(0)}
      className={cn(PANEL, 'mx-auto w-full max-w-xl px-5 py-8 text-center sm:px-8')}
    >
      <div className="relative mx-auto grid h-24 w-24 place-items-center">
        <span
          aria-hidden="true"
          className="paired-breathe absolute -inset-1.5 rounded-full border-[3px] border-[#e0723f]/40 dark:border-[#f0956a]/40"
        />
        <MemberAvatar member={partner} size="2xl" online={onlineCount >= 2} />
      </div>
      <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
        {grading ? 'Locking both scores' : `${partnerName} is still taking the test`}
      </h2>
      <p className="mt-2 inline-flex items-center gap-1.5 text-[15px] text-slate-600 dark:text-slate-300">
        <ReiconLock className="h-4 w-4 shrink-0" aria-hidden="true" />
        Your answers are locked. Results show together.
      </p>
      {showClock && (
        <p className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full bg-[#f4f3fb] px-3.5 py-1.5 text-sm font-semibold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
          At most
          <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {clock(deadline - now)}
          </span>
          left
        </p>
      )}
      <div className="mt-6 grid gap-2.5 text-left sm:grid-cols-2">
        <ParticipantCard member={mine} isMine roomState={room.state} />
        <ParticipantCard member={partner} roomState={room.state} online={onlineCount >= 2} />
      </div>
    </m.section>
  );
}
