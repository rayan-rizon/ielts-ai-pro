import React, { useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MUTED, NUM } from '@/features/dashboard/components/primitives';
import { FIELD } from '../entry/AuthFields';
import { SlidingPill } from '../motion/PanelMotion';
import { ExamDatePicker } from './ExamDatePicker';
import { EASE_OUT } from '../motion/motionTokens';
import { examNote } from '../../services/studentProgress';

const REVEAL = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.22, ease: EASE_OUT },
};
const QUIET =
  'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] disabled:opacity-50';

function Chip({ on, label, count, onClick }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        'relative isolate inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]',
        on ? 'text-[#3f47c4] dark:text-[#dfe1ff]' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {on && (
        <SlidingPill
          group="student-batch"
          className="rounded-lg border border-[#5a63df]/30 bg-[#5a63df]/[0.08] dark:border-[#8f97ff]/30 dark:bg-[#8f97ff]/[0.12]"
        />
      )}
      {label}
      <span className={cn(NUM, 'text-[11px] opacity-70')}>{count}</span>
    </button>
  );
}

function BatchForm({ initial, busy, onSave, onCancel }) {
  const [name, setName] = useState(initial?.name || '');
  const [examDate, setExamDate] = useState(initial?.exam_date || '');
  const submit = (e) => {
    e.preventDefault();
    if (name.trim()) onSave({ name: name.trim(), exam_date: examDate });
  };
  return (
    <form
      onSubmit={submit}
      className="mt-3 grid gap-3 rounded-xl border border-[#e4e2f0] bg-[#fbfbfe] p-3 sm:grid-cols-[1fr_15rem_auto] sm:items-end dark:border-white/10 dark:bg-white/[0.02]"
    >
      <label className="block text-xs font-bold text-foreground">
        Batch name
        <input
          autoFocus
          required
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Morning batch, January"
          className={cn(FIELD, 'mt-1 h-9')}
        />
      </label>
      <div className="block text-xs font-bold text-foreground">
        <span id="batch-exam-date-label">
          Exam date <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <div className="mt-1" role="group" aria-labelledby="batch-exam-date-label">
          <ExamDatePicker id="batch-exam-date" value={examDate} onChange={setExamDate} />
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={cn(
            QUIET,
            'h-9 text-muted-foreground hover:bg-[#f1f0fa] hover:text-foreground dark:hover:bg-white/5'
          )}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className={cn(QUIET, 'h-9 bg-[#5a63df] px-3.5 text-white hover:bg-[#4d55c7]')}
        >
          {initial ? 'Save batch' : 'Create batch'}
        </button>
      </div>
    </form>
  );
}

function ConfirmRemove({ busy, onRemove, onKeep }) {
  return (
    <>
      <span className={MUTED}>Remove batch? Students stay.</span>
      <button
        type="button"
        disabled={busy}
        onClick={onRemove}
        className={cn(
          QUIET,
          'text-[rgb(var(--signal-fault))] hover:bg-[rgb(var(--signal-fault)/0.08)]'
        )}
      >
        Remove
      </button>
      <button
        type="button"
        onClick={onKeep}
        className={cn(QUIET, 'text-muted-foreground hover:text-foreground')}
      >
        Keep
      </button>
    </>
  );
}

function EditRemove({ onEdit, onAskRemove }) {
  return (
    <>
      <button
        type="button"
        onClick={onEdit}
        className={cn(QUIET, 'text-[#4d56cf] hover:bg-[#5a63df]/[0.07] dark:text-[#bfc3ff]')}
      >
        <Pencil className="h-3.5 w-3.5" /> Edit
      </button>
      <button
        type="button"
        onClick={onAskRemove}
        className={cn(QUIET, 'text-muted-foreground hover:text-[rgb(var(--signal-fault))]')}
      >
        <Trash2 className="h-3.5 w-3.5" /> Remove
      </button>
    </>
  );
}

function BatchDetails({ batch, count, busy, onEdit, onRemove }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <CalendarDays className="h-3.5 w-3.5 text-[#5a63df]" aria-hidden="true" />
        {examNote(batch)}
      </span>
      <span className={MUTED}>
        <span className={cn(NUM, 'font-semibold text-foreground')}>{count}</span>{' '}
        {count === 1 ? 'student' : 'students'}
      </span>
      <span className="ms-auto flex items-center gap-1">
        {confirming ? (
          <ConfirmRemove busy={busy} onRemove={onRemove} onKeep={() => setConfirming(false)} />
        ) : (
          <EditRemove onEdit={onEdit} onAskRemove={() => setConfirming(true)} />
        )}
      </span>
    </div>
  );
}

function BatchChips({ batches, counts, value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Batch"
      className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto"
    >
      <Chip
        on={value === 'all'}
        label="All students"
        count={counts.all}
        onClick={() => onChange('all')}
      />
      {batches.map((batch) => (
        <Chip
          key={batch.id}
          on={value === batch.id}
          label={batch.name}
          count={counts[batch.id] || 0}
          onClick={() => onChange(batch.id)}
        />
      ))}
      {batches.length > 0 && (
        <Chip
          on={value === 'none'}
          label="No batch"
          count={counts.none}
          onClick={() => onChange('none')}
        />
      )}
    </div>
  );
}

// Under the chips: the batch form while creating or editing, otherwise the chosen batch's details.
function BatchPanel({ form, selected, counts, busy, onSave, onCancel, onEdit, onRemove }) {
  let content = null;
  if (form)
    content = (
      <m.div key={form} {...REVEAL} className="overflow-hidden">
        <BatchForm
          initial={form === 'edit' ? selected : null}
          busy={busy}
          onSave={onSave}
          onCancel={onCancel}
        />
      </m.div>
    );
  else if (selected)
    content = (
      <m.div key={selected.id} {...REVEAL} className="overflow-hidden">
        <BatchDetails
          batch={selected}
          count={counts[selected.id] || 0}
          busy={busy}
          onEdit={onEdit}
          onRemove={() => onRemove(selected.id)}
        />
      </m.div>
    );
  return (
    <AnimatePresence initial={false} mode="wait">
      {content}
    </AnimatePresence>
  );
}

// Batch filter, plus creating, editing and removing batches.
export function BatchBar({ batches, counts, value, onChange, busy, onSave, onRemove }) {
  const [form, setForm] = useState(null);
  const selected = batches.find((b) => b.id === value);
  const save = async (fields) => {
    const saved = await onSave({ ...fields, batch_id: form === 'edit' ? selected?.id : undefined });
    if (!saved) return;
    setForm(null);
    if (form === 'new' && saved.id) onChange(saved.id);
  };
  return (
    <div>
      <div className="flex items-center gap-2">
        <BatchChips batches={batches} counts={counts} value={value} onChange={onChange} />
        <button
          type="button"
          onClick={() => setForm(form === 'new' ? null : 'new')}
          className={cn(
            QUIET,
            'shrink-0 border border-dashed border-[#5a63df]/40 text-[#4d56cf] hover:bg-[#5a63df]/[0.06] dark:text-[#bfc3ff]'
          )}
        >
          <Plus className="h-3.5 w-3.5" /> New batch
        </button>
      </div>
      <BatchPanel
        form={form}
        selected={selected}
        counts={counts}
        busy={busy}
        onSave={save}
        onCancel={() => setForm(null)}
        onEdit={() => setForm('edit')}
        onRemove={onRemove}
      />
    </div>
  );
}
