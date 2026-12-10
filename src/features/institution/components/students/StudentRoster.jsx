import React, { useMemo, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Search, Users, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM, PANEL } from '@/features/dashboard/components/primitives';
import { StatusBadge } from '../StatusBadge';
import { EASE_OUT } from '../motion/motionTokens';
import { StudentRowActions } from './StudentRowActions';
import { BatchBar } from './BatchBar';
import {
  formatBand,
  getAccessUntilLabel,
  isInactive,
  lastActiveLabel,
  matchesRow,
  rosterRows,
  SKILLS,
  trend,
} from '../../services/studentProgress';

const STATUS_FILTERS = [
  ['all', 'All'],
  ['inactive', 'Needs a nudge'],
  ['active', 'Active'],
  ['invited', 'Invitation sent'],
  ['waiting', 'Waiting'],
  ['expired', 'Expired'],
];

function countBy(rows, test) {
  return rows.reduce((total, row) => total + (test(row) ? 1 : 0), 0);
}

function statusCount(rows, key) {
  if (key === 'all') return rows.length;
  if (key === 'inactive') return countBy(rows, (r) => isInactive(r.progress));
  return countBy(rows, (r) => r.seat.status === key);
}

function chipTone(on, key) {
  if (!on)
    return 'border-[#e4e2f0] bg-white text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]';
  return key === 'inactive'
    ? 'border-[rgb(var(--signal-warn)/0.5)] bg-[rgb(var(--signal-warn)/0.1)] text-[rgb(var(--signal-warn))]'
    : 'border-[#5a63df]/40 bg-[#5a63df]/[0.08] text-[#4d56cf] dark:text-[#c3c7ff]';
}

function StatusChips({ rows, value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Student status" className="flex flex-wrap gap-1.5">
      {STATUS_FILTERS.map(([key, label]) => {
        const count = statusCount(rows, key);
        if (count === 0 && !['all', value].includes(key)) return null;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={value === key}
            onClick={() => onChange(key)}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
              chipTone(value === key, key)
            )}
          >
            {label}
            <span className={cn(NUM, 'opacity-70')}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}

function SkillCell({ letter, name, skill }) {
  const direction = trend(skill);
  return (
    <span
      title={skill ? `${name}: ${formatBand(skill.latest)}` : `${name}: no score yet`}
      className="inline-flex w-[3.4rem] items-center gap-1"
    >
      <span className="text-[10px] font-bold text-muted-foreground">{letter}</span>
      <span
        className={cn(
          NUM,
          'text-xs font-semibold',
          skill ? 'text-foreground' : 'text-muted-foreground/60'
        )}
      >
        {skill ? formatBand(skill.latest) : '–'}
      </span>
      {direction === 'up' && (
        <ArrowUpRight className="h-3 w-3 text-[rgb(var(--signal-ok))]" aria-label="up" />
      )}
      {direction === 'down' && (
        <ArrowDownRight className="h-3 w-3 text-[rgb(var(--signal-fault))]" aria-label="down" />
      )}
    </span>
  );
}

function BandCell({ progress }) {
  if (!progress) return <span className={MUTED}>–</span>;
  const target = progress.target_band;
  return (
    <span className="whitespace-nowrap">
      <span className={cn(NUM, 'text-sm font-bold text-foreground')}>
        {formatBand(progress.estimated_band)}
      </span>
      {target != null && (
        <span className={cn(MUTED, 'ms-1 text-[11px]')}>
          / <span className={NUM}>{formatBand(target)}</span>
        </span>
      )}
    </span>
  );
}

function ActivityCell({ progress }) {
  if (!progress) return <span className={MUTED}>Not joined yet</span>;
  const quiet = isInactive(progress);
  return (
    <span className="block whitespace-nowrap">
      <span
        className={cn(
          'text-xs font-semibold',
          quiet ? 'text-[rgb(var(--signal-warn))]' : 'text-foreground'
        )}
      >
        {lastActiveLabel(progress.last_active)}
      </span>
      <span className={cn(MUTED, 'block text-[11px]')}>
        <span className={NUM}>{progress.tests_7d}</span> tests this week
      </span>
    </span>
  );
}

function RosterRow({ row, batchName, selected, onToggle, rowProps }) {
  const { seat, progress } = row;
  const name = progress?.name || seat.recipient_name || seat.recipient_email;
  return (
    <tr
      className={cn(
        'transition-colors',
        selected ? 'bg-[#5a63df]/[0.05]' : 'hover:bg-[#f7f7fb] dark:hover:bg-white/[0.02]'
      )}
    >
      <td className="w-8 !pe-0">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          aria-label={`Select ${name}`}
          className="h-4 w-4 accent-[#5a63df]"
        />
      </td>
      <td className="max-w-[15rem]">
        <p className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-bold text-foreground">{name}</span>
          {batchName && (
            <span className="shrink-0 rounded bg-[#5a63df]/[0.08] px-1.5 py-px text-[10px] font-semibold text-[#4d56cf] dark:text-[#c3c7ff]">
              {batchName}
            </span>
          )}
        </p>
        {name !== seat.recipient_email && (
          <p className="truncate text-[11px] text-muted-foreground">{seat.recipient_email}</p>
        )}
      </td>
      <td>
        <BandCell progress={progress} />
      </td>
      <td>
        <span className="flex gap-1.5">
          {SKILLS.map(([key, letter, label]) => (
            <SkillCell key={key} letter={letter} name={label} skill={progress?.skills?.[key]} />
          ))}
        </span>
      </td>
      <td>
        <ActivityCell progress={progress} />
      </td>
      <td>
        <StatusBadge status={seat.status} />
        <span
          className={cn(MUTED, 'mt-0.5 block whitespace-nowrap font-mono text-[11px] tabular-nums')}
        >
          {getAccessUntilLabel(seat)}
        </span>
      </td>
      <td className="text-right">
        <StudentRowActions seat={seat} {...rowProps} />
      </td>
    </tr>
  );
}

function BulkBar({ count, batches, busy, onMove, onClear }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className="sticky bottom-4 z-10 mx-auto mt-3 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl border border-[#5a63df]/30 bg-white px-3 py-2 shadow-[0_8px_24px_-12px_rgba(40,40,90,0.35)] dark:bg-[#17161f]"
    >
      <span className="text-xs font-bold text-foreground">
        <span className={NUM}>{count}</span> selected
      </span>
      <select
        aria-label="Move selected students to a batch"
        disabled={busy}
        value=""
        onChange={(e) => onMove(e.target.value === 'none' ? null : e.target.value)}
        className="h-8 rounded-lg border border-[#e4e2f0] bg-white px-2 text-xs font-semibold text-foreground dark:border-white/10 dark:bg-white/[0.04]"
      >
        <option value="" disabled>
          Move to batch…
        </option>
        {batches.map((batch) => (
          <option key={batch.id} value={batch.id}>
            {batch.name}
          </option>
        ))}
        <option value="none">Remove from batch</option>
      </select>
      <button
        type="button"
        aria-label="Clear selection"
        onClick={onClear}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-[#f1f0fa] hover:text-foreground dark:hover:bg-white/5"
      >
        <X className="h-4 w-4" />
      </button>
    </m.div>
  );
}

function RosterEmpty({ hasStudents }) {
  return (
    <div className="px-6 py-10 text-center">
      <Users className="mx-auto h-5 w-5 text-[#5a63df]" aria-hidden="true" />
      <p className="mt-2 text-sm font-bold text-foreground">
        {hasStudents ? 'No students match this view' : 'No students yet'}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {hasStudents
          ? 'Clear the search or pick another filter.'
          : 'Students you add show up here with their scores and practice.'}
      </p>
    </div>
  );
}

function useSelection() {
  const [ids, setIds] = useState(() => new Set());
  const toggle = (id) =>
    setIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setAll = (list, on) => setIds(on ? new Set(list) : new Set());
  return { ids, toggle, setAll, clear: () => setIds(new Set()) };
}

function batchCounts(rows) {
  const counts = { all: rows.length, none: 0 };
  for (const { seat } of rows) {
    if (seat.batch_id) counts[seat.batch_id] = (counts[seat.batch_id] || 0) + 1;
    else counts.none += 1;
  }
  return counts;
}

function RosterTable({ rows, batches, selection, rowProps }) {
  const names = new Map(batches.map((b) => [b.id, b.name]));
  const allOn = rows.length > 0 && rows.every((r) => selection.ids.has(r.seat.id));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-2.5">
        <thead className="border-b border-[#eceafa] text-[11px] font-semibold text-muted-foreground dark:border-white/[0.07]">
          <tr>
            <th scope="col" className="w-8 !pe-0">
              <input
                type="checkbox"
                checked={allOn}
                onChange={(e) =>
                  selection.setAll(
                    rows.map((r) => r.seat.id),
                    e.target.checked
                  )
                }
                aria-label="Select all students in this view"
                className="h-4 w-4 accent-[#5a63df]"
              />
            </th>
            <th scope="col">Student</th>
            <th scope="col">Band / target</th>
            <th scope="col">Latest scores</th>
            <th scope="col">Activity</th>
            <th scope="col">Access</th>
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eceafa] dark:divide-white/[0.06]">
          {rows.map((row) => (
            <RosterRow
              key={row.seat.id}
              row={row}
              batchName={names.get(row.seat.batch_id)}
              selected={selection.ids.has(row.seat.id)}
              onToggle={() => selection.toggle(row.seat.id)}
              rowProps={rowProps}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Students with their batch, band, latest scores and activity; filter, select and regroup.
export function StudentRoster({
  seats,
  progress,
  busy,
  rowProps,
  onBatchSave,
  onBatchRemove,
  onMove,
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [batch, setBatch] = useState('all');
  const selection = useSelection();
  const { batches, students } = progress.data;
  const all = useMemo(() => rosterRows(seats, students), [seats, students]);
  const scope = { query: query.trim().toLowerCase(), batch };
  // Status chips count within the chosen batch and search; the list also applies the status.
  const inScope = all.filter((row) => matchesRow(row, { ...scope, status: 'all' }));
  const visible = inScope.filter((row) => matchesRow(row, { ...scope, status }));
  const move = async (batchId) => {
    if (await onMove([...selection.ids], batchId)) selection.clear();
  };
  const remove = async (id) => {
    if (await onBatchRemove(id)) setBatch('all');
  };
  return (
    <section aria-labelledby="student-roster" className={cn(PANEL, 'overflow-visible')}>
      <div className="space-y-3 border-b border-[#eceafa] p-4 sm:p-5 dark:border-white/[0.07]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="student-roster" className="text-base font-extrabold text-foreground">
            Students
          </h2>
          <div className={cn('relative w-full sm:w-64', !all.length && 'hidden')}>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label="Search students"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email"
              className="h-9 w-full rounded-lg border border-[#e4e2f0] bg-white pl-9 pr-3 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-[#5a63df] focus:ring-2 focus:ring-[#5a63df]/15 dark:border-white/10 dark:bg-white/[0.03]"
            />
          </div>
        </div>
        <BatchBar
          batches={batches}
          counts={batchCounts(all)}
          value={batch}
          onChange={setBatch}
          busy={busy}
          onSave={onBatchSave}
          onRemove={remove}
        />
        {all.length > 0 && <StatusChips rows={inScope} value={status} onChange={setStatus} />}
        {progress.error && (
          <p role="alert" className="text-xs text-[rgb(var(--signal-fault))]">
            Scores could not load: {progress.error}
          </p>
        )}
      </div>
      {visible.length ? (
        <RosterTable rows={visible} batches={batches} selection={selection} rowProps={rowProps} />
      ) : (
        <RosterEmpty hasStudents={all.length > 0} />
      )}
      <AnimatePresence>
        {selection.ids.size > 0 && (
          <BulkBar
            count={selection.ids.size}
            batches={batches}
            busy={busy}
            onMove={move}
            onClear={selection.clear}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
