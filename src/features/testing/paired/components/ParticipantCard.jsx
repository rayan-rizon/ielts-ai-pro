import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Pill } from '@/features/dashboard/components/primitives.jsx';
import { cn } from '@/lib/cn';
import { memberName } from '../utils/avatar';
import MemberAvatar from './MemberAvatar';
import { SWAP } from './pairedTheme';
import { memberStatus } from '../utils/flow';

function finishNote(member) {
  if (member.interrupted) return 'Connection or playback was interrupted.';
  if (member.finish_reason === 'deadline') return 'Time ran out; saved answers were submitted.';
  if (member.finish_reason === 'left') return 'Left early; saved answers were submitted.';
  return '';
}

/** One student's tile: real avatar, name and a live status. */
export default function ParticipantCard({
  member,
  isMine = false,
  roomState = 'lobby',
  online,
  detail,
}) {
  const name = memberName(member, isMine ? 'You' : 'Friend');
  const status = memberStatus(member, roomState);
  const note = finishNote(member) || detail;
  const alreadyHasYou = /\byou\b/i.test(name);

  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-[#ebeaf7] bg-[#fbfbfe] p-3.5 dark:border-white/11 dark:bg-white/5.5">
      <MemberAvatar member={member} isMine={isMine} size="lg" online={online} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
          {name}
          {isMine && !alreadyHasYou && (
            <span className="ml-1 font-semibold text-slate-500 dark:text-slate-400">(you)</span>
          )}
        </p>
        {note && (
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{note}</p>
        )}
      </div>
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span key={status.label} {...SWAP} className="shrink-0">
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
    </div>
  );
}
