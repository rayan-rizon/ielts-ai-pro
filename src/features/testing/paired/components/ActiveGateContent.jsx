import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { MICRO, MUTED, NUM, PANEL, TITLE } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import RoomLoading from './RoomLoading';
import MemberAvatar from './MemberAvatar';
import { EASE_OUT } from './pairedTheme';

/** The server starts both tests 5 seconds after the host presses start. */
const LEAD_SECONDS = 5;
const RING = 2 * Math.PI * 92;

function StartCountdown({ countdown, room }) {
  const mine = room?.members?.find((member) => member.user_id === room.actor_id);
  const partner = room?.members?.find((member) => member.user_id !== room.actor_id);
  const fraction = Math.min(1, countdown / LEAD_SECONDS);
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center bg-[#f4f3fb] p-6 dark:bg-[#08080a]"
      role="status"
      aria-live="polite"
    >
      <div
        className={cn(PANEL, 'flex w-full max-w-sm flex-col items-center px-8 py-9 text-center')}
      >
        <p className={cn(MICRO, 'text-[#5a63df] dark:text-[#afb5ff]')}>Starting together</p>
        <div className="relative my-5 h-[200px] w-[200px]">
          <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              strokeWidth="8"
              className="stroke-[#eceaf6] dark:stroke-white/[0.07]"
            />
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - fraction)}
              className="stroke-[#5a63df] transition-[stroke-dashoffset] duration-1000 ease-linear dark:stroke-[#8f97ff]"
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <AnimatePresence mode="popLayout" initial={false}>
              <m.span
                key={countdown}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className={cn(NUM, 'text-7xl font-black text-slate-900 dark:text-white')}
              >
                {countdown}
              </m.span>
            </AnimatePresence>
          </div>
        </div>
        <div className="flex">
          <MemberAvatar member={mine} isMine size="lg" ring />
          {partner && <MemberAvatar member={partner} size="lg" ring className="-ml-3" />}
        </div>
        <p className={cn(MUTED, 'mt-3 text-sm')}>
          The test opens for both of you at the same second.
        </p>
      </div>
    </div>
  );
}

export default function ActiveGateContent({
  conflict,
  room,
  countdown,
  expired,
  initial,
  children,
  onCheckResults,
}) {
  if (conflict) {
    return (
      <div
        role="alert"
        className={cn(
          PANEL,
          'm-4 p-4 border-amber-500/30 bg-amber-500/5 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm'
        )}
      >
        <span className="text-slate-800 dark:text-slate-100">
          This attempt changed in another tab. Reload to restore its latest saved answers.
        </span>
        <Button size="sm" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    );
  }

  if (countdown > 0) {
    return <StartCountdown countdown={countdown} room={room} />;
  }

  if (expired) {
    return (
      <div
        className="flex flex-col flex-1 h-full min-h-0 overflow-y-auto items-center justify-center p-6 bg-[#f8f7fd] dark:bg-[#08080a]"
        role="status"
      >
        <div
          className={cn(
            PANEL,
            'p-6 text-center max-w-sm w-full flex flex-col items-center shadow-xs'
          )}
        >
          <p className={cn(TITLE, 'text-base mb-2')}>Time is up</p>
          <p className={cn(MUTED, 'text-xs mb-4')}>
            Your last server-saved answers are being finalized.
          </p>
          <Button className="bg-[#5a63df] text-white hover:bg-[#4d55c7]" onClick={onCheckResults}>
            Check results
          </Button>
        </div>
      </div>
    );
  }

  if (initial) {
    return children;
  }

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 overflow-y-auto">
      <RoomLoading />
    </div>
  );
}
