import React, { useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Building2, ChevronDown, CreditCard, Tag, Users } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM } from '@/features/dashboard/components/primitives';
import { ACTION_LABELS, historyChanges, historySubject } from '../../services/history';
import { actorName, actorRole, historyKind, timeOfDay } from '../../services/historyGroups';
import { EASE_OUT } from '../motion/motionTokens';

const KIND = {
  institution: { icon: Building2, tone: 'bg-[#5a63df]/10 text-[#4d56cf] dark:text-[#c3c7ff]' },
  students: { icon: Users, tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-300' },
  pricing: { icon: Tag, tone: 'bg-amber-500/12 text-amber-600 dark:text-amber-300' },
  billing: {
    icon: CreditCard,
    tone: 'bg-[rgb(var(--signal-ok)/0.12)] text-[rgb(var(--signal-ok))]',
  },
};

function Changes({ changes }) {
  const [open, setOpen] = useState(false);
  if (!changes.length) return null;
  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4d56cf] hover:text-[#3b44b5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] rounded-sm dark:text-[#bfc3ff]"
      >
        View {changes.length} {changes.length === 1 ? 'change' : 'changes'}
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.dl
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <div className="mt-2 divide-y divide-[#eceafa] rounded-lg border border-[#ebeaf7] bg-[#fbfbfe] text-xs dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-white/[0.02]">
              {changes.map((change) => (
                <div key={change.key} className="grid gap-1 px-3 py-2 sm:grid-cols-[9rem_1fr]">
                  <dt className="text-muted-foreground">{change.label}</dt>
                  <dd className="min-w-0 break-words">
                    {!change.created && (
                      <>
                        <span className="text-muted-foreground line-through">{change.before}</span>
                        <span aria-label="changed to" className="mx-1.5 text-muted-foreground">
                          →
                        </span>
                      </>
                    )}
                    <span className="font-semibold text-foreground">{change.after}</span>
                  </dd>
                </div>
              ))}
            </div>
          </m.dl>
        )}
      </AnimatePresence>
    </div>
  );
}

export function HistoryEntry({ entry, seats }) {
  const { icon: Icon, tone } = KIND[historyKind(entry.action)];
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-4 top-9 w-px bg-[#e4e2f0] last:hidden dark:bg-white/[0.08]"
      />
      <span
        aria-hidden="true"
        className={cn(
          'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          tone
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="text-[13px] font-bold text-foreground">
            {ACTION_LABELS[entry.action] || 'Institution activity'}
          </p>
          <time dateTime={entry.created_at} className={cn(NUM, MUTED, 'text-[11px]')}>
            {timeOfDay(entry.created_at)}
          </time>
        </div>
        <p className="mt-0.5 break-words text-xs font-semibold text-[#4d56cf] dark:text-[#bfc3ff]">
          {historySubject(entry, seats)}
        </p>
        {entry.reason && (
          <p className="mt-1 break-words text-xs leading-relaxed text-foreground/85">
            {entry.reason}
          </p>
        )}
        <p className={cn(MUTED, 'mt-1.5 text-[11px]')}>
          {actorRole(entry)}{' '}
          <span className="font-semibold text-foreground">{actorName(entry)}</span>
        </p>
        <Changes changes={historyChanges(entry)} />
      </div>
    </li>
  );
}
