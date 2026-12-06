import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { Pill } from '@/features/dashboard/components/primitives.jsx';
import {
  ReiconArrowLeft,
  ReiconBookOpen,
  ReiconClock,
  ReiconHeadphones,
  ReiconLock,
} from '@/components/ui/reicon';
import { cn } from '@/lib/cn';
import MemberAvatar from './MemberAvatar';
import SessionSteps from './SessionSteps';
import { duoCopy, roomStatus, stepForRoom } from '../utils/flow';
import { EASE_OUT, SWAP, testLabel } from './pairedTheme';

function HeaderChip({ icon: Icon, children }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-[#f4f3fb] px-2 text-xs font-semibold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
      <Icon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      {children}
    </span>
  );
}

function StatusPill({ status }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span key={status.label} {...SWAP}>
        <Pill tone={status.tone} className="px-2.5 py-1 text-[11px]">
          <span
            aria-hidden="true"
            className={cn(
              'h-1.5 w-1.5 rounded-full bg-current',
              status.live && 'motion-safe:animate-pulse'
            )}
          />
          {status.label}
        </Pill>
      </m.span>
    </AnimatePresence>
  );
}

function BackButton({ type, label }) {
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate(`/${type}`);
  };
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={`Back to ${label} Library`}
      className="group -ml-1.5 inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 py-1 text-[13px] font-semibold text-slate-600 transition-colors duration-150 hover:text-[#5a63df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:text-slate-300 dark:hover:text-[#afb5ff]"
    >
      <ReiconArrowLeft
        className="h-4 w-4 transition-transform duration-150 ease-smooth-out group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
      Back to {label} tests
    </button>
  );
}

function TestCover({ type }) {
  const Icon = type === 'listening' ? ReiconHeadphones : ReiconBookOpen;
  return (
    <div
      aria-hidden="true"
      className="hidden h-[66px] w-[54px] shrink-0 sm:flex flex-col justify-between rounded-[10px] bg-[#5a63df] p-2 text-white dark:bg-[#6b73ec]"
    >
      <Icon className="h-4 w-4" />
      <span className="space-y-1">
        <span className="block h-[3px] w-full rounded-full bg-white/40" />
        <span className="block h-[3px] w-3/4 rounded-full bg-white/40" />
        <span className="block h-[3px] w-5/6 rounded-full bg-white/40" />
      </span>
    </div>
  );
}

function PartnerSlot({ partner, live, onlineCount }) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {partner ? (
        <m.span
          key="partner"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className="-ml-3"
        >
          <MemberAvatar
            member={partner}
            size="lg"
            ring
            online={live ? onlineCount >= 2 : undefined}
          />
        </m.span>
      ) : (
        <m.span
          key="seat"
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
          className="-ml-3 grid h-11 w-11 place-items-center rounded-full border-2 border-dashed border-[#cdd1f7] bg-white text-lg font-bold text-[#5a63df] ring-[3px] ring-white dark:border-[#8f97ff]/40 dark:bg-[#141319] dark:ring-[#141319]"
          aria-hidden="true"
        >
          +
        </m.span>
      )}
    </AnimatePresence>
  );
}

function HeaderDuo({ room, onlineCount }) {
  const mine = room?.members?.find((member) => member.user_id === room.actor_id);
  const partner = room?.members?.find((member) => member.user_id !== room.actor_id);
  const duo = duoCopy(room, partner, onlineCount);
  const live = Boolean(room) && ['lobby', 'running'].includes(room.state);
  return (
    <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
      <div className="order-2 min-w-0 text-left sm:order-1 sm:text-right">
        <AnimatePresence mode="popLayout" initial={false}>
          <m.p
            key={duo.title}
            {...SWAP}
            className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100"
          >
            {duo.title}
          </m.p>
        </AnimatePresence>
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{duo.sub}</p>
      </div>
      <div className="order-1 flex sm:order-2">
        <MemberAvatar member={mine} isMine size="lg" ring online={live ? true : undefined} />
        <PartnerSlot partner={partner} live={live} onlineCount={onlineCount} />
      </div>
    </div>
  );
}

/**
 * The one header for every step of a paired session: what the test is, who is
 * in the room, and where the two of you are in the flow.
 */
export default function PairedRoomHeader({ room, testType, title, duration, onlineCount = 0 }) {
  const type = room?.test_type || testType || 'reading';
  const label = testLabel(type);
  const seconds = room?.duration_seconds || duration;

  return (
    <header className="overflow-hidden rounded-[14px] border border-[#e4e2f0] bg-linear-to-b from-white to-[#faf9ff] dark:border-white/[0.07] dark:from-[#141319] dark:to-[#100f15]">
      <div className="flex items-center justify-between gap-3 border-b border-[#efeef6] px-4 py-2.5 sm:px-5 dark:border-white/[0.05]">
        <BackButton type={type} label={label} />
        <StatusPill status={roomStatus(room)} />
      </div>

      <div className="flex flex-wrap items-center gap-4 px-4 py-4 sm:flex-nowrap sm:px-5 sm:py-5">
        <TestCover type={type} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {label} · Test with a friend
          </p>
          <h1 className="mt-0.5 truncate text-lg font-extrabold tracking-tight text-slate-900 sm:text-[22px] dark:text-white">
            {room?.title || title || `${label} practice`}
          </h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {seconds && <HeaderChip icon={ReiconClock}>{Math.ceil(seconds / 60)} min</HeaderChip>}
            <HeaderChip icon={ReiconLock}>Answers stay private</HeaderChip>
          </div>
        </div>
        <HeaderDuo room={room} onlineCount={onlineCount} />
      </div>

      <SessionSteps step={stepForRoom(room)} />
    </header>
  );
}
