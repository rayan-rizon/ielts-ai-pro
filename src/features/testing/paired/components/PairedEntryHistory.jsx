import React from 'react';
import { Link } from 'react-router-dom';
import {
  PANEL,
  Pill,
  ROW_CHEVRON,
  ROW_HOVER,
  TILE,
} from '@/features/dashboard/components/primitives.jsx';
import { ReiconChevronRight } from '@/components/ui/reicon';
import { cn } from '@/lib/cn';

const STATE_COPY = {
  lobby: { label: 'Lobby open', tone: 'accent' },
  running: { label: 'In progress', tone: 'warn' },
  grading: { label: 'Locking scores', tone: 'warn' },
  complete: { label: 'Results ready', tone: 'ok' },
};

function testLabel(type) {
  return type === 'listening' ? 'Listening' : 'Reading';
}

export default function PairedEntryHistory({ history, type, passageId }) {
  if (!history || history.length === 0) return null;

  return (
    <section className={cn(PANEL, 'overflow-hidden')}>
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">
            Your recent rooms
          </h3>
          <Pill tone="neutral" className="px-2 py-0.5 text-[11px]">
            {history.length} {history.length === 1 ? 'room' : 'rooms'}
          </Pill>
        </div>
        <ul className="space-y-1.5">
          {history.map((room) => {
            const stateInfo = STATE_COPY[room.state] || { label: room.state, tone: 'neutral' };
            return (
              <li key={room.id}>
                <Link
                  to={`/${type}-test/${passageId}?room=${room.id}`}
                  className={cn(
                    TILE,
                    ROW_HOVER,
                    'group flex items-center justify-between gap-3 rounded-lg p-3 text-[13px]'
                  )}
                >
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {room.title || `${testLabel(type)} Practice`}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <Pill tone={stateInfo.tone}>{stateInfo.label}</Pill>
                    <ReiconChevronRight className={cn(ROW_CHEVRON, 'h-3.5 w-3.5')} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
