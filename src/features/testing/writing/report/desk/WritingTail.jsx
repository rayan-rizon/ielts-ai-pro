import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { DayTicks } from '@/features/testing/report-desk/components/DeskTail';
import { SectionHead } from '@/features/testing/report-desk/components/deskUi';
import { currentWeek } from '@/features/testing/speaking/utils/speakingReportPractice';
import { AddToPlan } from '../components/AddToPlan';
import { drillText } from '../drillText';
import { DRILL_MINUTES } from '../planAdditions';
import { useFixedItems } from '../useFixedItems';
import { FixRow, fixKey } from './FixRow';

/** Fixes whose words could not be found in the essay, so none is lost. */
export function OtherFixes({ t, fixes, fixed }) {
  if (!fixes.length) return null;
  return (
    <section className="rd-card" aria-labelledby="desk-other">
      <SectionHead id="desk-other" title={t('otherFixes')} sub={t('otherFixesSub')} />
      <ul className="rd-fxs rd-cols2">
        {fixes.map((fix) => (
          <FixRow
            key={fix.n}
            t={t}
            fix={fix}
            done={fixed.fixed.includes(fixKey(fix))}
            onToggle={() => fixed.toggle(fixKey(fix))}
          />
        ))}
      </ul>
    </section>
  );
}

export function WorkedWell({ t, band, strengths, summary }) {
  if (!strengths.length && !summary) return null;
  return (
    <section className="rd-card" aria-labelledby="desk-works">
      <h2 className="rd-h2" id="desk-works">
        {strengths.length ? t('worksTitle') : t('whyYouGot', { band })}
      </h2>
      {strengths.length > 0 && (
        <ul className="rd-works" style={{ marginTop: 6 }}>
          {strengths.map((item) => (
            <li key={item}>
              <Check size={20} strokeWidth={2.6} aria-hidden="true" />
              <span dir="auto">{item}</span>
            </li>
          ))}
        </ul>
      )}
      {summary && (
        <div style={{ marginTop: 14 }}>
          {strengths.length > 0 && <h3 className="rd-h4">{t('whyYouGot', { band })}</h3>}
          <p className="rd-lead" dir="auto">
            {summary}
          </p>
        </div>
      )}
    </section>
  );
}

const REWRITE_LABEL = { revise: 'drillRewriteStart', compare: 'drillRewriteCompare' };

function DrillAction({ drill, text, t, onRevise, onOpen }) {
  if (drill.id === 'rewrite')
    return (
      <button
        type="button"
        className="rd-b"
        onClick={() => (drill.action === 'revise' ? onRevise() : onOpen(drill.paragraph.index))}
      >
        {t(REWRITE_LABEL[drill.action] ?? 'showInEssay')}
      </button>
    );
  if (!drill.to || !text.link) return <span />;
  return (
    <Link to={drill.to} className="rd-b">
      {text.link}
    </Link>
  );
}

/** Ticked days are kept in this browser with the report, like its ticked fixes. */
function usePracticeDays(reportKey, markedAt) {
  const { fixed, toggle } = useFixedItems(`week:${reportKey}`);
  const week = useMemo(() => currentWeek(markedAt), [markedAt]);
  const keys = week.map((day) => day.key);
  const idOf = (drill, key) => `${drill.id}|${key}`;
  const doneFor = (drill) => keys.filter((key) => fixed.includes(idOf(drill, key)));
  return { week, doneFor, toggleFor: (drill) => (key) => toggle(idOf(drill, key)) };
}

export function WritingPractice({
  t,
  drills,
  sessionId,
  taskType,
  reportKey,
  markedAt,
  onRevise,
  onOpen,
}) {
  const days = usePracticeDays(reportKey, markedAt);
  if (!drills.length) return null;
  const total = drills.reduce((sum, drill) => sum + days.doneFor(drill).length, 0);
  return (
    <section className="rd-card" aria-labelledby="desk-practice">
      <div className="rd-hd">
        <SectionHead id="desk-practice" title={t('weekTitle')} sub={t('weekSub')} />
        <AddToPlan t={t} drills={drills} sessionId={sessionId} taskType={taskType} />
      </div>
      <ol style={{ marginTop: 10 }}>
        {drills.map((drill, index) => {
          const text = drillText(t, drill);
          return (
            <li key={drill.id} className="rd-dr">
              <span className="rd-no rd-num">{index + 1}</span>
              <div>
                <h3 className="rd-h4">
                  {text.title}
                  <small>{t('aboutMinutes', { n: DRILL_MINUTES[drill.id] })}</small>
                </h3>
                <p>{text.why}</p>
              </div>
              <DayTicks
                t={t}
                title={text.title}
                week={days.week}
                done={days.doneFor(drill)}
                onToggle={days.toggleFor(drill)}
              />
              <DrillAction t={t} drill={drill} text={text} onRevise={onRevise} onOpen={onOpen} />
            </li>
          );
        })}
      </ol>
      <p className="rd-small rd-num" role="status">
        {t('weekDone', { count: total })}
      </p>
    </section>
  );
}
