import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Users } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NUM, PANEL } from '@/features/dashboard/components/primitives';
import { StatusBadge } from '../StatusBadge';
import { date } from '../institutionUtils';
import { STATUS_LABELS } from '../../services/history';
import { AddStudents } from '../students/AddStudents';

const ROW_ACTION =
  'h-7 px-2 text-xs font-semibold text-[#4d56cf] hover:bg-[#5a63df]/[0.07] hover:text-[#3b44b5] dark:text-[#bfc3ff] dark:hover:text-white';
const ROW_DANGER =
  'h-7 px-2 text-xs font-semibold text-[rgb(var(--signal-fault))] hover:bg-[rgb(var(--signal-fault)/0.08)] hover:text-[rgb(var(--signal-fault))]';

function StudentRowActions({ seat, admin, busy, usable, statusActive, act, open }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-0.5">
      {seat.status === 'invited' && (
        <>
          <Button
            variant="ghost"
            size="sm"
            className={ROW_ACTION}
            disabled={busy || !usable(seat) || !statusActive}
            onClick={() =>
              act('invite', {
                seat_id: seat.id,
                email: seat.recipient_email,
                name: seat.recipient_name,
              })
            }
          >
            Resend
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={ROW_ACTION}
            onClick={() => open('invite', 'Reassign unused seat', { seat })}
          >
            Reassign
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={ROW_DANGER}
            disabled={busy}
            onClick={() => act('cancel', { seat_id: seat.id })}
          >
            Cancel invite
          </Button>
        </>
      )}
      {admin && (
        <>
          {['active', 'expired'].includes(seat.status) && (
            <Button
              variant="ghost"
              size="sm"
              className={ROW_ACTION}
              onClick={() => open('extend', 'Extend student access', { seat })}
            >
              Extend
            </Button>
          )}
          {seat.status === 'waiting' && (
            <Button
              variant="ghost"
              size="sm"
              className={ROW_ACTION}
              onClick={() => open('release', 'Release waiting seat', { seat })}
            >
              Release
            </Button>
          )}
          {seat.activated_at && seat.status === 'active' && (
            <Button
              variant="ghost"
              size="sm"
              className={ROW_ACTION}
              onClick={() => open('correct', 'Correct seat recipient', { seat })}
            >
              Correct
            </Button>
          )}
          {seat.status !== 'revoked' && (
            <Button
              variant="ghost"
              size="sm"
              className={ROW_DANGER}
              onClick={() => open('revoke', 'Revoke student access', { seat })}
            >
              Revoke
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function getAccessUntilLabel(seat) {
  if (seat.status === 'waiting') {
    return 'After current access';
  }
  if (seat.status === 'invited') {
    return `Accept by ${date(seat.activation_deadline)}`;
  }
  return date(seat.access_until);
}

const FILTERS = ['all', 'invited', 'waiting', 'active', 'expired', 'revoked'];

function statusCounts(seats) {
  const counts = Object.fromEntries(FILTERS.map((f) => [f, 0]));
  for (const seat of seats) {
    if (seat.status === 'available') continue;
    counts.all += 1;
    if (seat.status in counts) counts[seat.status] += 1;
  }
  return counts;
}

function FilterChips({ seats, value, onChange }) {
  const counts = statusCounts(seats);
  return (
    <div role="group" aria-label="Student status" className="flex flex-wrap gap-1.5">
      {FILTERS.filter((f) => f === 'all' || counts[f] > 0 || f === value).map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={value === f}
          onClick={() => onChange(f)}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
            value === f
              ? 'border-[#5a63df]/40 bg-[#5a63df]/[0.08] text-[#4d56cf] dark:border-[#8f97ff]/35 dark:bg-[#8f97ff]/[0.12] dark:text-[#c3c7ff]'
              : 'border-[#e4e2f0] bg-white text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]'
          )}
        >
          {f === 'all' ? 'All' : STATUS_LABELS[f] || f}
          <span className={cn(NUM, 'text-[11px] opacity-70')}>{counts[f]}</span>
        </button>
      ))}
    </div>
  );
}

function StudentRow({ seat, rowProps }) {
  return (
    <tr className="transition-colors hover:bg-[#f7f7fb] dark:hover:bg-white/[0.02]">
      <td className="max-w-[16rem]">
        <p className="truncate font-bold text-foreground">
          {seat.recipient_name || seat.recipient_email}
        </p>
        {seat.recipient_name && (
          <p className="truncate text-[11px] text-muted-foreground">{seat.recipient_email}</p>
        )}
      </td>
      <td>
        <span className="font-semibold text-foreground">
          {seat.tier === 'premium' ? 'Premium' : 'Pro'}
        </span>
        <span className="block text-[11px] text-muted-foreground">
          {seat.source === 'complimentary' ? 'Free seat' : 'Purchased'}
        </span>
      </td>
      <td>
        <StatusBadge status={seat.status} />
      </td>
      <td className="font-mono tabular-nums">{getAccessUntilLabel(seat)}</td>
      <td className="text-right">
        <StudentRowActions seat={seat} {...rowProps} />
      </td>
    </tr>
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
          ? 'Clear the search or pick another status.'
          : 'Students you invite show up here with their status.'}
      </p>
    </div>
  );
}

function StudentRoster({ seats, studentSeats, search, setSearch, filter, setFilter, rowProps }) {
  const hasStudents = seats.some((s) => s.status !== 'available');
  return (
    <section aria-labelledby="student-roster" className={cn(PANEL, 'overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceafa] p-4 dark:border-white/[0.07]">
        <h2 id="student-roster" className="text-sm font-extrabold text-foreground">
          Students
        </h2>
        <div className={cn('relative w-full sm:w-64', !hasStudents && 'hidden')}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search students"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-9"
          />
        </div>
        {hasStudents && (
          <div className="w-full">
            <FilterChips seats={seats} value={filter} onChange={setFilter} />
          </div>
        )}
      </div>
      {studentSeats.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5">
            <thead className="border-b border-[#eceafa] text-[11px] font-semibold text-muted-foreground dark:border-white/[0.07]">
              <tr>
                {['Student', 'Plan', 'Status', 'Access until', ''].map((x, n) => (
                  <th key={n} scope="col">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceafa] dark:divide-white/[0.06]">
              {studentSeats.map((s) => (
                <StudentRow key={s.id} seat={s} rowProps={rowProps} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <RosterEmpty hasStudents={hasStudents} />
      )}
    </section>
  );
}

export function StudentsTab({
  institution,
  seats,
  allocations,
  studentSeats,
  orderId,
  setOrderId,
  open,
  act,
  busy,
  usable,
  search,
  setSearch,
  filter,
  setFilter,
  csv,
  setCsv,
  importResults,
  setImportResults,
  importCsv,
  admin,
  joinLinks = [],
  onBuySeats,
}) {
  const statusActive = institution.status === 'active';
  const rowProps = { admin, busy, usable, statusActive, act, open };
  return (
    <div className="space-y-4">
      <AddStudents
        {...{ institution, seats, allocations, orderId, setOrderId, act, busy, joinLinks }}
        upload={{ csv, setCsv, importResults, setImportResults, importCsv }}
        onBuySeats={onBuySeats}
      />
      <StudentRoster {...{ seats, studentSeats, search, setSearch, filter, setFilter, rowProps }} />
    </div>
  );
}

export default StudentsTab;
