import React, { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Headphones,
  Lock,
  Mic,
  PenTool,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  MICRO,
  MUTED,
  NUM,
  PANEL,
  Pill,
  ROW_CHEVRON,
  TILE,
  TITLE,
  WELL,
} from '@/features/dashboard/components/primitives';
import { getModuleHref, MOCK_MODULE_LABELS, MOCK_MODULE_ORDER } from './mockLibrary';

const MODULE_ICONS = {
  reading: BookOpen,
  listening: Headphones,
  writing: PenTool,
  speaking: Mic,
};

function getModuleMeta(type) {
  return { ...MOCK_MODULE_LABELS[type], icon: MODULE_ICONS[type] };
}

function getModuleState(paper, session, isSetLocked) {
  if (!paper) return 'unavailable';
  if (session?.is_completed) return 'completed';
  if (session) return 'in-progress';
  if (isSetLocked) return 'locked';
  return 'ready';
}

function getSetStats(modules, sessions, isSetLocked) {
  let availableCount = 0;
  let completedCount = 0;
  let inProgressCount = 0;
  const moduleScores = {};

  for (const type of MOCK_MODULE_ORDER) {
    const paper = modules[type];
    const session = paper ? sessions[paper.id] : null;
    const state = getModuleState(paper, session, isSetLocked);
    if (state !== 'unavailable') availableCount += 1;
    if (state === 'completed') {
      completedCount += 1;
      if (session?.score != null && Number.isFinite(Number(session.score))) {
        moduleScores[type] = Number(session.score);
      }
    } else if (state === 'in-progress') {
      inProgressCount += 1;
    }
  }

  const scoredValues = Object.values(moduleScores);
  const rawAvg =
    scoredValues.length > 0
      ? scoredValues.reduce((sum, val) => sum + val, 0) / scoredValues.length
      : null;
  const overallBand = rawAvg != null ? (Math.round(rawAvg * 2) / 2).toFixed(1) : null;
  const isFullMockScored = availableCount > 0 && scoredValues.length === availableCount;
  const isFullyCompleted = availableCount > 0 && completedCount === availableCount;
  const hasActivity = completedCount > 0 || inProgressCount > 0;

  return {
    availableCount,
    completedCount,
    inProgressCount,
    moduleScores,
    scoredCount: scoredValues.length,
    overallBand,
    isFullMockScored,
    isFullyCompleted,
    hasActivity,
  };
}

function formatSubtitle({ availableCount, completedCount, inProgressCount, isLocked }) {
  if (isLocked) return `${availableCount}/4 skills · Upgrade to unlock`;
  if (availableCount > 0 && completedCount === availableCount) {
    return `All ${availableCount} skills completed`;
  }
  const parts = [`${availableCount}/4 skills`];
  if (completedCount > 0) parts.push(`${completedCount} done`);
  if (inProgressCount > 0) parts.push(`${inProgressCount} in progress`);
  return parts.join(' · ');
}

function CardStatusBadge({ isLocked, stats }) {
  if (isLocked) {
    return (
      <Pill tone="warn" className="shrink-0">
        <Lock className="h-3 w-3" />
        Locked
      </Pill>
    );
  }
  if (stats.isFullyCompleted) {
    return (
      <Pill tone="ok" className="shrink-0">
        <CheckCircle2 className="h-3 w-3" />
        Completed
      </Pill>
    );
  }
  if (stats.hasActivity) {
    return (
      <Pill tone="accent" className="shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-[#5a63df] dark:bg-[#8f97ff]" />
        In Progress
      </Pill>
    );
  }
  return (
    <Pill tone="neutral" className="shrink-0">
      Available
    </Pill>
  );
}

function UnavailableModuleTile({ meta }) {
  const Icon = meta.icon;
  return (
    <div
      aria-disabled="true"
      className="flex h-12 items-center gap-2 rounded-lg border border-dashed border-[#e4e2f0] bg-[#f4f3fb]/60 px-2.5 dark:border-white/[0.08] dark:bg-white/[0.02]"
    >
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-200/60 text-slate-400 dark:bg-white/[0.05] dark:text-slate-600">
        <Icon className="h-3.5 w-3.5" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[11px] font-bold leading-tight text-slate-400 dark:text-slate-500">
          {meta.label}
        </span>
        <span className="mt-0.5 text-[9px] font-semibold leading-none text-slate-400/80 dark:text-slate-600">
          Coming soon
        </span>
      </div>
    </div>
  );
}

function LockedModuleTile({ meta }) {
  const Icon = meta.icon;
  return (
    <div
      aria-disabled="true"
      className={cn(TILE, 'flex h-12 items-center gap-2 px-2.5 opacity-65 dark:opacity-60')}
    >
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400 dark:bg-white/[0.06] dark:text-slate-500">
        <Icon className="h-3.5 w-3.5" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[11px] font-bold leading-tight text-slate-600 dark:text-slate-300">
          {meta.label}
        </span>
        <span className="mt-0.5 text-[9px] font-semibold leading-none text-slate-400 dark:text-slate-500">
          Locked
        </span>
      </div>
      <Lock className="h-3 w-3 shrink-0 text-slate-400 dark:text-slate-500" />
    </div>
  );
}

const STATE_TILE_STYLES = {
  completed:
    'border-[rgb(var(--signal-ok)/0.30)] bg-[rgb(var(--signal-ok)/0.05)] hover:border-[rgb(var(--signal-ok)/0.50)] hover:bg-[rgb(var(--signal-ok)/0.09)] dark:border-[rgb(var(--signal-ok)/0.28)] dark:bg-[rgb(var(--signal-ok)/0.10)] dark:hover:border-[rgb(var(--signal-ok)/0.45)]',
  'in-progress':
    'border-[#5a63df]/30 bg-[#5a63df]/[0.04] hover:border-[#5a63df]/55 hover:bg-[#5a63df]/[0.08] dark:border-[#8f97ff]/30 dark:bg-[#8f97ff]/[0.08] dark:hover:border-[#8f97ff]/50',
  ready:
    'hover:border-[#5a63df]/35 hover:bg-[#f7f6fd] dark:hover:border-[#8f97ff]/30 dark:hover:bg-white/[0.07]',
};

const STATE_ICON_STYLES = {
  completed: 'bg-[rgb(var(--signal-ok)/0.14)] text-[rgb(var(--signal-ok))]',
  'in-progress': 'bg-[#5a63df]/12 text-[#5a63df] dark:bg-[#8f97ff]/20 dark:text-[#afb5ff]',
  ready:
    'bg-slate-100 text-slate-500 group-hover/module:bg-[#5a63df]/10 group-hover/module:text-[#5a63df] dark:bg-white/[0.08] dark:text-slate-300 dark:group-hover/module:bg-[#8f97ff]/18 dark:group-hover/module:text-[#afb5ff]',
};

function ModuleStatusLine({ state, score }) {
  if (state === 'completed') {
    return (
      <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold leading-none text-[rgb(var(--signal-ok))]">
        <Check className="h-2.5 w-2.5 shrink-0" strokeWidth={2.75} />
        {score != null ? <span className={NUM}>Band {score.toFixed(1)}</span> : 'Done'}
      </span>
    );
  }
  if (state === 'in-progress') {
    return (
      <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold leading-none text-[#5a63df] dark:text-[#afb5ff]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#5a63df] dark:bg-[#8f97ff]" />
        Resume
      </span>
    );
  }
  return (
    <span className="mt-0.5 text-[10px] font-semibold leading-none text-slate-400 dark:text-slate-500">
      Start
    </span>
  );
}

function ModuleTile({ type, paper, session, isSetLocked }) {
  const meta = getModuleMeta(type);
  const state = getModuleState(paper, session, isSetLocked);

  if (state === 'unavailable') return <UnavailableModuleTile meta={meta} />;
  if (state === 'locked') return <LockedModuleTile meta={meta} />;

  const Icon = meta.icon;
  const score =
    state === 'completed' && session?.score != null && Number.isFinite(Number(session.score))
      ? Number(session.score)
      : null;

  return (
    <Link
      to={getModuleHref(type, paper)}
      className={cn(
        TILE,
        STATE_TILE_STYLES[state],
        'group/module flex h-12 items-center gap-2 px-2.5 transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#131315]'
      )}
    >
      <span
        className={cn(
          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors duration-150',
          STATE_ICON_STYLES[state]
        )}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={2.15} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[11px] font-bold leading-tight text-slate-800 dark:text-slate-100">
          {meta.label}
        </span>
        <ModuleStatusLine state={state} score={score} />
      </div>
      <ChevronRight className={cn('h-3.5 w-3.5', ROW_CHEVRON)} />
    </Link>
  );
}

const SEGMENT_TONES = {
  completed: 'bg-[rgb(var(--signal-ok))]',
  'in-progress': 'bg-[#5a63df] dark:bg-[#8f97ff]',
  ready: 'bg-[#e4e2f0] dark:bg-white/10',
  locked: 'bg-[#e4e2f0]/70 dark:bg-white/[0.06]',
  unavailable: 'bg-[#eceafa]/70 dark:bg-white/[0.04]',
};

function CardFooter({ modules, sessions, stats, isLocked }) {
  if (isLocked) {
    return (
      <div className="mt-3.5 border-t border-[#eceafa] pt-3 dark:border-white/[0.07]">
        <Link
          to="/pricing?plan=pro"
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#5a63df]/25 bg-[#5a63df]/[0.05] text-xs font-bold text-[#4f57cf] transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-[#5a63df]/45 hover:bg-[#5a63df]/[0.10] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-[#8f97ff]/25 dark:bg-[#8f97ff]/10 dark:text-[#b4b9ff] dark:hover:bg-[#8f97ff]/16"
        >
          <Lock className="h-3.5 w-3.5" />
          Unlock full mock set
        </Link>
      </div>
    );
  }

  const hasAnyScore = stats.overallBand != null;

  return (
    <div className="mt-3.5 space-y-2 border-t border-[#eceafa] pt-3 dark:border-white/[0.07]">
      <div className="flex items-center gap-1" aria-label="Skill completion progress">
        {MOCK_MODULE_ORDER.map((type) => {
          const paper = modules[type];
          const state = getModuleState(paper, paper ? sessions[paper.id] : null, false);
          return (
            <span
              key={type}
              title={`${MOCK_MODULE_LABELS[type].label}: ${state.replace('-', ' ')}`}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-200',
                SEGMENT_TONES[state]
              )}
            />
          );
        })}
      </div>

      <div
        className={cn(
          WELL,
          'flex items-center justify-between gap-2 rounded-lg border border-[#ebeaf7] px-2.5 py-2 dark:border-white/[0.06]'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
              stats.isFullMockScored
                ? 'border-[rgb(var(--signal-ok)/0.35)] bg-[rgb(var(--signal-ok)/0.10)] text-[rgb(var(--signal-ok))]'
                : hasAnyScore
                  ? 'border-[#5a63df]/30 bg-[#5a63df]/[0.08] text-[#5a63df] dark:border-[#8f97ff]/30 dark:bg-[#8f97ff]/15 dark:text-[#afb5ff]'
                  : 'border-[#e4e2f0] bg-white text-slate-400 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-500'
            )}
          >
            <span className={cn(NUM, 'text-[13px] font-extrabold leading-none')}>
              {stats.overallBand ?? '—'}
            </span>
          </div>
          <div className="flex min-w-0 flex-col">
            <span className={cn(MICRO, MUTED, 'truncate leading-none')}>Mock Band</span>
            <span
              className={cn(
                NUM,
                'mt-0.5 text-[10px] font-bold leading-none text-slate-600 dark:text-slate-300'
              )}
            >
              {stats.scoredCount}/{stats.availableCount} scored
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {MOCK_MODULE_ORDER.map((type) => {
            const score = stats.moduleScores[type];
            const isAvailable = !!modules[type];
            return (
              <div
                key={type}
                title={`${MOCK_MODULE_LABELS[type].label}: ${
                  score != null
                    ? `Band ${score.toFixed(1)}`
                    : isAvailable
                      ? 'Not scored'
                      : 'Coming soon'
                }`}
                className={cn(
                  'flex min-w-[26px] flex-col items-center rounded-md px-1 py-0.5',
                  score != null
                    ? 'border border-[#e4e2f0] bg-white dark:border-white/10 dark:bg-white/[0.07]'
                    : isAvailable
                      ? 'bg-white/60 dark:bg-white/[0.03]'
                      : 'opacity-35'
                )}
              >
                <span className="text-[8px] font-extrabold uppercase leading-none text-slate-400 dark:text-slate-500">
                  {MOCK_MODULE_LABELS[type].short}
                </span>
                <span
                  className={cn(
                    NUM,
                    'mt-0.5 text-[10px] font-bold leading-none',
                    score != null
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-300 dark:text-slate-600'
                  )}
                >
                  {score != null ? score.toFixed(1) : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MockTestCard({ set, sessions, isLocked }) {
  const stats = useMemo(
    () => getSetStats(set.modules, sessions, isLocked),
    [set.modules, sessions, isLocked]
  );
  const effectivelyLocked = isLocked && !stats.hasActivity;
  const paddedNumber = String(set.number).padStart(2, '0');

  return (
    <article
      className={cn(PANEL, 'flex h-full flex-col p-3.5 sm:p-4', effectivelyLocked && 'opacity-90')}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              WELL,
              'flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-[#e4e2f0] dark:border-white/10'
            )}
          >
            <span
              className={cn(
                'text-[8px] font-extrabold uppercase tracking-[0.12em] leading-none',
                effectivelyLocked
                  ? 'text-slate-400 dark:text-slate-500'
                  : 'text-[#5a63df] dark:text-[#afb5ff]'
              )}
            >
              SET
            </span>
            <span
              className={cn(
                NUM,
                'mt-0.5 text-sm font-extrabold leading-none',
                effectivelyLocked
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-slate-900 dark:text-slate-50'
              )}
            >
              {paddedNumber}
            </span>
          </div>

          <div className="min-w-0">
            <h2 className={cn(TITLE, 'truncate text-sm leading-snug')}>{set.title}</h2>
            <p className={cn('mt-0.5 truncate text-[11px] font-medium', MUTED)}>
              {formatSubtitle({ ...stats, isLocked: effectivelyLocked })}
            </p>
          </div>
        </div>

        <CardStatusBadge isLocked={effectivelyLocked} stats={stats} />
      </div>

      <div className="mt-3.5 grid grow grid-cols-2 content-start gap-2">
        {MOCK_MODULE_ORDER.map((type) => {
          const paper = set.modules[type];
          return (
            <ModuleTile
              key={type}
              type={type}
              paper={paper}
              session={paper ? sessions[paper.id] : null}
              isSetLocked={effectivelyLocked}
            />
          );
        })}
      </div>

      <CardFooter
        modules={set.modules}
        sessions={sessions}
        stats={stats}
        isLocked={effectivelyLocked}
      />
    </article>
  );
}

export default memo(MockTestCard);
