import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ArrowRight } from 'lucide-react';
import { DeskHero } from '@/features/testing/report-desk/components/DeskHero';
import { AvaCard } from '@/features/testing/report-desk/components/DeskTail';
import {
  ENGLISH,
  PenMark,
  Seen,
  SectionHead,
} from '@/features/testing/report-desk/components/deskUi';
import { bandText, idsToRaise, pairScale } from '@/features/testing/report-desk/deskModel';
import { drillsFor } from '../drillsFor';
import { drillText } from '../drillText';
import { reportDate } from '../resultFacts';
import { useReportContent } from '../useReportContent';
import { MarkKey, SectionButtons } from './MarkedSections';
import { NothingToFix } from './WritingFixes';
import { buildSheet, shortPen } from './writingDeskModel';

const BOTH_DRAFT =
  'Compare my two Writing tasks and tell me which one to work on first to raise my band.';
const NAMES = { 'Task 1': 'task1', 'Task 2': 'task2' };

/** Task 2 is twice as wide because it counts twice. */
function Weights({ t, first, second, band, onOpen }) {
  return (
    <div className="rd-wt">
      <button type="button" className="rd-w1" onClick={() => onOpen('Task 1')}>
        {t('task1')}
        <b className="rd-num">{bandText(first)}</b>
      </button>
      <i aria-hidden="true">+</i>
      <button type="button" className="rd-w2" onClick={() => onOpen('Task 2')}>
        {t('weightTwice')}
        <b className="rd-num">{bandText(second)}</b>
      </button>
      <i aria-hidden="true">=</i>
      <div className="rd-w3">
        {t('weightBand')}
        <b className="rd-num">{bandText(band)}</b>
      </div>
    </div>
  );
}

function PairRow({ t, label, first, second, at }) {
  const [low, high] = [Math.min(first, second), Math.max(first, second)];
  const same = first === second;
  return (
    <div className="rd-dbr">
      <span>{label}</span>
      <div className="rd-dbt">
        <span className="rd-sr">
          {t('task1')}: {bandText(first)}. {t('task2')}: {bandText(second)}.
        </span>
        <u
          className="rd-grow"
          aria-hidden="true"
          style={{ insetInlineStart: `${at(low)}%`, width: `${at(high) - at(low)}%` }}
        />
        <i
          className="rd-d1 rd-pop"
          aria-hidden="true"
          style={{ insetInlineStart: `calc(${at(first)}% - ${same ? 11 : 0}px)` }}
        >
          1
        </i>
        <i
          className="rd-d2 rd-pop"
          aria-hidden="true"
          style={{ insetInlineStart: `calc(${at(second)}% + ${same ? 11 : 0}px)`, '--i': 4 }}
        >
          2
        </i>
      </div>
    </div>
  );
}

const ROWS = ['task', 'organisation', 'vocabulary', 'grammar'];

/** The same four scores for each task on one line, so the gap can be seen. */
function Pairs({ t, first, second }) {
  const rows = ROWS.map((id) => {
    const [a, b] = [first, second].map((criteria) => criteria.find((row) => row.id === id));
    if (!a || !b) return null;
    // The first score has a different official name in each task.
    const label = a.label === b.label ? a.label : `${a.label} / ${b.label}`;
    return { id, label, first: a.score, second: b.score };
  }).filter(Boolean);
  if (!rows.length) return null;
  const { ticks, at } = pairScale(rows.flatMap((row) => [row.first, row.second]));
  return (
    <div className="rd-db rd-seen">
      <div className="rd-dbr" aria-hidden="true">
        <span />
        <div className="rd-dbt rd-axis">
          {ticks.map((tick) => (
            <span key={tick} className="rd-num" style={{ insetInlineStart: `${at(tick)}%` }}>
              {tick}
            </span>
          ))}
        </div>
      </div>
      {rows.map((row) => (
        <PairRow key={row.id} t={t} {...row} at={at} />
      ))}
    </div>
  );
}

function TaskSections({ t, task, onOpen }) {
  return (
    <div>
      <h3 className="rd-h3">
        {t(NAMES[task.type])}{' '}
        <span className="rd-small rd-num">{t('toFixCount', { count: task.sheet.all.length })}</span>
      </h3>
      <SectionButtons
        t={t}
        paragraphs={task.sheet.paragraphs}
        onChoose={(index) => onOpen(task.type, index)}
      />
      <div className="rd-act">
        <button type="button" className="rd-b" onClick={() => onOpen(task.type)}>
          {t('openTask', { task: t(NAMES[task.type]) })}
          <ArrowRight size={17} className="rd-flip" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const Bars = ({ paragraphs, index }) => {
  const longest = Math.max(...paragraphs.map((entry) => entry.words));
  return (
    <span className="rd-mini rd-tall" aria-hidden="true">
      {paragraphs.map((entry) => (
        <i
          key={entry.index}
          className={entry.index === index ? 'rd-rise rd-on' : 'rd-rise'}
          style={{ height: `${(entry.words / longest) * 100}%`, '--i': entry.index }}
        />
      ))}
    </span>
  );
};

/** One rewrite per task, and grammar when it is a share of both. */
function sharedDrills(t, tasks) {
  const rewrites = tasks.flatMap(({ type, content, feedback, sheet }) => {
    const drill = drillsFor(content, feedback, null).find((item) => item.id === 'rewrite');
    if (!drill) return [];
    return [{ type, index: drill.paragraph.index, sheet, ...drillText(t, drill) }];
  });
  const total = tasks.reduce((sum, task) => sum + task.sheet.all.length, 0);
  const count = tasks.reduce((sum, task) => sum + task.sheet.counts.grammar, 0);
  if (!count) return rewrites;
  const pen = tasks.map((task) => shortPen(task.sheet.all, 'grammar')).find(Boolean);
  const drill = { id: 'grammar', count, total, to: '/grammar' };
  return [{ pen, to: '/grammar', ...drillText(t, drill) }, ...rewrites];
}

function DrillCard({ t, drill, number, onOpen }) {
  return (
    <article className="rd-card rd-f3">
      <div className="rd-pic">
        {drill.type ? (
          <Bars paragraphs={drill.sheet.paragraphs} index={drill.index} />
        ) : (
          drill.pen && (
            <span {...ENGLISH}>
              <PenMark {...drill.pen} />
            </span>
          )
        )}
      </div>
      <div className="rd-tx">
        <h3 className="rd-h3">
          <span className="rd-num">{number}</span>
          <span>
            {drill.type && `${t(NAMES[drill.type])}: `}
            {drill.title}
          </span>
        </h3>
        <p>{drill.why}</p>
        {drill.to ? (
          <Link className="rd-b" to={drill.to}>
            {drill.link}
          </Link>
        ) : (
          <button type="button" className="rd-b" onClick={() => onOpen(drill.type, drill.index)}>
            {t('showInEssay')}
            <ArrowRight size={17} className="rd-flip" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}

function useTask(type, feedback, sessionId, t) {
  const content = useReportContent({ feedback, shown: feedback, sessionId, t });
  return { type, feedback, content, sheet: buildSheet(content) };
}

/**
 * Both tasks on one page. It shows scores and counts only: the marker's own words
 * stay in each task's report, where they are translated.
 */
export function BothTasks({ t, feedbacks, band, sessionId, onOpen }) {
  const { userProfile } = useAuth();
  const target = userProfile?.target_band_score;
  const first = useTask('Task 1', feedbacks['Task 1'], sessionId, t);
  const second = useTask('Task 2', feedbacks['Task 2'], sessionId, t);
  const tasks = [first, second];
  const rows = tasks.map(({ type, feedback }) => ({
    id: type,
    label: t(NAMES[type]),
    score: Number(feedback.overallBand),
  }));
  const [weaker, ...others] = idsToRaise(rows);
  const drills = sharedDrills(t, tasks);
  return (
    <>
      <DeskHero
        t={t}
        score={band}
        previous={null}
        target={target}
        overallLabel={t('weightBand')}
        dateLabel={reportDate(second.feedback.generatedAt, t.language)}
        summary={
          weaker && !others.length ? t('raiseOne', { skill: t(NAMES[weaker]) }) : t('combinedHint')
        }
      >
        <div className="rd-scores">
          <h2 className="rd-h2">{t('weightTitle')}</h2>
          <Weights
            t={t}
            first={first.feedback.overallBand}
            second={second.feedback.overallBand}
            band={band}
            onOpen={onOpen}
          />
          <h3 className="rd-h4" style={{ marginTop: 18 }}>
            {t('pairTitle')}
          </h3>
          <p className="rd-small">{t('pairSub')}</p>
          <Pairs t={t} first={first.content.criteria} second={second.content.criteria} />
        </div>
      </DeskHero>
      <Seen className="rd-card" aria-labelledby="desk-sections">
        <div className="rd-hd">
          <SectionHead id="desk-sections" title={t('sectionsTitle')} sub={t('sectionsSub')} />
          <MarkKey t={t} />
        </div>
        <div className="rd-row rd-c2" style={{ marginTop: 14 }}>
          {tasks.map((task) => (
            <TaskSections key={task.type} t={t} task={task} onOpen={onOpen} />
          ))}
        </div>
      </Seen>
      {drills.length ? (
        <Seen aria-labelledby="desk-fixes">
          <SectionHead id="desk-fixes" title={t('fixesTitle')} sub={t('fixesSub')} />
          <div className="rd-row rd-cards" style={{ '--n': drills.length }}>
            {drills.map((drill, index) => (
              <DrillCard
                key={drill.type ?? 'grammar'}
                t={t}
                drill={drill}
                number={index + 1}
                onOpen={onOpen}
              />
            ))}
          </div>
        </Seen>
      ) : (
        <NothingToFix t={t} />
      )}
      {sessionId && <AvaCard t={t} skill="Writing" sessionId={sessionId} draft={BOTH_DRAFT} />}
    </>
  );
}
