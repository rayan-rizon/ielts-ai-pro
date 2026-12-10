import React, { useEffect, useRef, useState } from 'react';
import { History, Loader2, Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, PANEL } from '@/features/dashboard/components/primitives';
import { institutionRequest } from '../services/institutions';
import { dayLabel, groupByDay } from '../services/historyGroups';
import { HistoryEntry } from './history/HistoryEntry';
import { SlidingPill } from './motion/PanelMotion';

const KINDS = [
  ['all', 'All'],
  ['institution', 'Institution'],
  ['students', 'Students'],
  ['pricing', 'Pricing'],
  ['billing', 'Payments'],
];

// Loads history pages for one filter; answers for an old filter are dropped.
function useHistory(institutionId, category, query) {
  const [page, setPage] = useState(null);
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const version = useRef(0);

  const load = async (cursor = null, generation = version.current) => {
    setBusy(true);
    setError('');
    try {
      const result = await institutionRequest('history', {
        institution_id: institutionId,
        category,
        search: query,
        cursor,
      });
      if (generation !== version.current) return;
      setEntries((previous) => (cursor ? [...previous, ...result.entries] : result.entries));
      setPage(result);
    } catch (e) {
      if (generation === version.current) setError(e.message);
    } finally {
      if (generation === version.current) setBusy(false);
    }
  };

  useEffect(() => {
    const generation = ++version.current;
    setEntries([]);
    setPage(null);
    load(null, generation);
    return () => {
      version.current = generation + 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [institutionId, category, query]);

  return { page, entries, error, busy, load };
}

function KindChips({ value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="History activity type"
      className="flex flex-wrap gap-1 rounded-xl border border-[#e4e2f0] bg-[#f4f3fb] p-1 dark:border-white/10 dark:bg-white/[0.03]"
    >
      {KINDS.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'relative isolate h-7 rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
            value === key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {value === key && (
            <SlidingPill
              group="history-kind"
              className="rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:bg-white/10"
            />
          )}
          {label}
        </button>
      ))}
    </div>
  );
}

function SearchBox({ onSearch }) {
  const [text, setText] = useState('');
  return (
    <form
      role="search"
      className="relative w-full sm:w-64"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text.trim());
      }}
    >
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        aria-label="Search history"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search reasons, emails"
        className="h-9 w-full rounded-lg border border-[#e4e2f0] bg-white pl-9 pr-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-[#5a63df] focus:ring-2 focus:ring-[#5a63df]/15 dark:border-white/10 dark:bg-white/[0.03]"
      />
    </form>
  );
}

function Timeline({ entries, seats }) {
  return groupByDay(entries).map((group) => (
    <section key={group.key} aria-label={dayLabel(group.key)} className="mb-6 last:mb-0">
      <h3 className="mb-3 text-xs font-bold text-muted-foreground">{dayLabel(group.key)}</h3>
      <ol aria-label="Institution history events">
        {group.entries.map((entry) => (
          <HistoryEntry key={entry.id} entry={entry} seats={seats} />
        ))}
      </ol>
    </section>
  ));
}

function ListEnd({ history, hasEntries }) {
  const { page, busy, load } = history;
  if (busy)
    return (
      <p role="status" className={cn(MUTED, 'flex items-center justify-center gap-2 py-3 text-xs')}>
        <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
      </p>
    );
  if (page?.next_cursor)
    return (
      <button
        type="button"
        onClick={() => load(page.next_cursor)}
        className="mx-auto block h-9 rounded-lg border border-[#e4e2f0] bg-white px-4 text-[13px] font-semibold text-foreground transition-colors hover:border-[#5a63df]/40 dark:border-white/10 dark:bg-white/[0.03]"
      >
        Load older activity
      </button>
    );
  if (!hasEntries) return null;
  return <p className={cn(MUTED, 'text-center text-xs')}>That is everything for this view.</p>;
}

function Empty() {
  return (
    <div className="py-10 text-center">
      <History className="mx-auto h-5 w-5 text-[#5a63df]" aria-hidden="true" />
      <p className="mt-2 text-sm font-bold text-foreground">No matching activity</p>
      <p className={cn(MUTED, 'mt-1 text-xs')}>Try another filter or search.</p>
    </div>
  );
}

export default function InstitutionHistory({ institutionId, seats = [] }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const history = useHistory(institutionId, category, query);
  const { entries, error, busy, load } = history;
  return (
    <section aria-labelledby="history-heading" className={cn(PANEL, 'overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceafa] p-5 dark:border-white/[0.07]">
        <div>
          <h2 id="history-heading" className="text-base font-extrabold text-foreground">
            History
          </h2>
          <p className={cn(MUTED, 'mt-0.5 text-[13px]')}>Every change to this institution.</p>
        </div>
        <SearchBox onSearch={setQuery} />
        <div className="w-full">
          <KindChips value={category} onChange={setCategory} />
        </div>
      </div>
      <div className="p-5">
        {error && (
          <p
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[rgb(var(--signal-fault)/0.3)] bg-[rgb(var(--signal-fault)/0.06)] px-3 py-2 text-xs text-[rgb(var(--signal-fault))]"
          >
            {error}
            <button type="button" className="font-bold underline" onClick={() => load()}>
              Try again
            </button>
          </p>
        )}
        <Timeline entries={entries} seats={seats} />
        {!busy && !error && !entries.length && <Empty />}
        <div className={entries.length ? 'mt-5' : ''}>
          <ListEnd history={history} hasEntries={entries.length > 0} />
        </div>
      </div>
    </section>
  );
}
