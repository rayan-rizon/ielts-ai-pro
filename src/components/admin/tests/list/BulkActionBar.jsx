import { m, AnimatePresence } from 'framer-motion';
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MICRO } from '../../ui/primitives';

// Actions for the selected rows. The library view offers status changes and
// Archive; the archive view offers Restore and permanent delete.
const BulkActionBar = ({
  count,
  archiveView,
  locked,
  onExport,
  onRestore,
  onDeleteForever,
  onActivate,
  onDraft,
  onArchive,
}) => (
  <AnimatePresence>
    {count > 0 && (
      <m.div
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[rgb(var(--signal-warn)/0.3)] bg-[rgb(var(--signal-warn)/0.06)]"
      >
        <span className={cn(MICRO, 'text-[rgb(var(--signal-warn))] shrink-0')}>
          {count} selected
        </span>
        <div className="w-px h-3.5 bg-[rgb(var(--signal-warn)/0.3)]" />
        <div className="flex items-center gap-1">
          <button
            onClick={onExport}
            className={cn(
              MICRO,
              'px-1.5 py-1 rounded text-stone-600 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/5'
            )}
          >
            Export
          </button>
          {archiveView ? (
            <>
              <button
                onClick={onRestore}
                disabled={locked}
                className={cn(
                  MICRO,
                  'px-1.5 py-1 rounded hover:bg-white/60 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed',
                  'inline-flex items-center gap-1 text-stone-700 dark:text-stone-200'
                )}
              >
                <ArchiveRestore className="w-2.5 h-2.5" />
                Restore
              </button>
              <button
                onClick={onDeleteForever}
                disabled={locked}
                className={cn(
                  MICRO,
                  'px-1.5 py-1 rounded hover:bg-white/60 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed',
                  'inline-flex items-center gap-1 text-[rgb(var(--signal-fault))]'
                )}
              >
                <Trash2 className="w-2.5 h-2.5" />
                Delete forever
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onActivate}
                disabled={locked}
                className={cn(
                  MICRO,
                  'px-1.5 py-1 rounded hover:bg-white/60 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed',
                  'text-[rgb(var(--signal-ok))]'
                )}
              >
                Activate
              </button>
              <button
                onClick={onDraft}
                disabled={locked}
                className={cn(
                  MICRO,
                  'px-1.5 py-1 rounded hover:bg-white/60 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed',
                  'text-stone-500'
                )}
              >
                Draft
              </button>
              <button
                onClick={onArchive}
                disabled={locked}
                className={cn(
                  MICRO,
                  'px-1.5 py-1 rounded hover:bg-white/60 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed',
                  'inline-flex items-center gap-1 text-[rgb(var(--signal-fault))]'
                )}
              >
                <Archive className="w-2.5 h-2.5" />
                Archive
              </button>
            </>
          )}
        </div>
      </m.div>
    )}
  </AnimatePresence>
);

export default BulkActionBar;
