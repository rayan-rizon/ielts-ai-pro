import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/features/auth/context/AuthContext';
import { cn } from '@/lib/cn';
import { getMemberAvatarUrl, initials, memberName } from '../utils/avatar';
import { EASE_OUT, PAL, YOU } from './pairedTheme';

const SIZES = {
  sm: 'h-6 w-6 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
  xl: 'h-16 w-16 text-lg',
  '2xl': 'h-24 w-24 text-2xl',
};

const DOT = {
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3 w-3',
  xl: 'h-3.5 w-3.5',
  '2xl': 'h-4 w-4',
};

function PresenceDot({ online, size }) {
  return (
    <AnimatePresence initial={false}>
      {online !== undefined && (
        <m.span
          key={online ? 'on' : 'off'}
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className={cn(
            'absolute bottom-0 right-0 rounded-full border-2 border-white dark:border-[#141319]',
            DOT[size],
            online ? 'bg-[rgb(var(--signal-ok))]' : 'bg-slate-300 dark:bg-slate-600'
          )}
        />
      )}
    </AnimatePresence>
  );
}

/**
 * A student's real profile avatar, with initials while it loads or when they
 * have none. `online` adds a presence dot; leave it undefined to show nothing.
 */
export default function MemberAvatar({
  member,
  isMine = false,
  size = 'md',
  online,
  ring = false,
  className,
}) {
  const { userProfile } = useAuth();
  const fallbackName = isMine ? userProfile?.full_name || 'You' : 'Friend';
  const name = memberName(member, fallbackName);
  const src = getMemberAvatarUrl(member, isMine, userProfile);

  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <Avatar
        className={cn(
          SIZES[size],
          'bg-[#f4f3fb] dark:bg-white/10',
          ring && 'ring-[3px] ring-white dark:ring-[#141319]'
        )}
      >
        {src && <AvatarImage src={src} alt="" className="object-cover" />}
        <AvatarFallback className={cn('font-bold', (isMine ? YOU : PAL).avatar)}>
          {initials(name)}
        </AvatarFallback>
      </Avatar>
      <PresenceDot online={online} size={size} />
    </span>
  );
}
