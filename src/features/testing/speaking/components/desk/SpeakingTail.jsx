import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check } from 'lucide-react';
import { AddToPlan } from '@/features/testing/writing/report/components/AddToPlan';
import { SectionHead } from '@/features/testing/report-desk/components/deskUi';
import { scrollToNode } from '@/features/testing/report-desk/deskHooks';
import { DayTicks } from '@/features/testing/report-desk/components/DeskTail';

function Reasons({ reasons, rows }) {
  if (!reasons.length) return null;
  const nameOf = (key) => rows.find((row) => row.id === key)?.label;
  return (
    <dl className="rd-row rd-c3" style={{ marginTop: 14 }}>
      {reasons.map((item) => (
        <div key={item.key}>
          <dt className="rd-h4">{nameOf(item.key)}</dt>
          <dd className="rd-small" dir="auto">
            {item.note}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The marker's own words: the overall comment, what worked, and why each score. */
export function ExaminerNotes({ t, summary, rows }) {
  const { conciseFeedback, strengths, criteria } = summary;
  const reasons = criteria.filter((item) => item.note);
  if (![conciseFeedback, strengths.length, reasons.length].some(Boolean)) return null;
  return (
    <section className="rd-card" aria-labelledby="desk-works">
      <h2 className="rd-h2" id="desk-works">
        {t(strengths.length ? 'worksTitle' : 'examinerNote')}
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
      {conciseFeedback && (
        <div style={{ marginTop: 14 }}>
          {strengths.length > 0 && <h3 className="rd-h4">{t('examinerNote')}</h3>}
          <p className="rd-lead" dir="auto">
            {conciseFeedback}
          </p>
        </div>
      )}
      <Reasons reasons={reasons} rows={rows} />
    </section>
  );
}

const PART_FOR = { part2_full_turn: 2, part3_opinion_turn: 3 };
const LINKS = { '/grammar': 'drillGrammarStart', '/vocabulary': 'drillVocabularyStart' };

/** The answer a drill is best practised on: its own part, else the shortest answer. */
function answerFor(drill, answers) {
  const inPart = answers.find((answer) => answer.part === PART_FOR[drill.id]);
  return inPart ?? [...answers].sort((a, b) => a.words - b.words)[0] ?? null;
}

function DrillAction({ t, drill, answers, onRehearse }) {
  if (LINKS[drill.route])
    return (
      <Link to={drill.route} className="rd-b">
        {t(LINKS[drill.route])}
      </Link>
    );
  const answer = answerFor(drill, answers);
  if (!answer) return <span />;
  return (
    <button type="button" className="rd-b" onClick={() => onRehearse(answer.id)}>
      {t('answerAgain')}
    </button>
  );
}

/** "Start" in the study plan links straight to this week's practice. */
function useScrollWhenLinked(id) {
  const ref = useRef(null);
  const linked = useLocation().hash === `#${id}`;
  useEffect(() => {
    if (linked) scrollToNode(ref.current);
  }, [linked]);
  return ref;
}

export function PracticeWeek({ t, drills, answers, schedule, sessionId, onRehearse }) {
  const ref = useScrollWhenLinked('desk-week');
  if (!drills.length) return null;
  const { practice, week, toggleDay } = schedule;
  const keys = week.map((day) => day.key);
  const doneFor = (drill) => (practice.days[drill.id] ?? []).filter((key) => keys.includes(key));
  const total = drills.reduce((sum, drill) => sum + doneFor(drill).length, 0);
  return (
    <section ref={ref} className="rd-card" aria-labelledby="desk-week">
      <div className="rd-hd">
        <SectionHead id="desk-week" title={t('weekTitle')} sub={t('weekSub')} />
        <AddToPlan t={t} drills={drills} sessionId={sessionId} taskType="Speaking" />
      </div>
      <ol style={{ marginTop: 10 }}>
        {drills.map((drill, index) => {
          const title = t(`drill_${drill.id}`);
          return (
            <li key={drill.id} className="rd-dr">
              <span className="rd-no rd-num">{index + 1}</span>
              <div>
                <h3 className="rd-h4">
                  {title}
                  <small>{t('aboutMinutes', { n: drill.minutes })}</small>
                </h3>
                <p>{t(`how_${drill.id}`)}</p>
              </div>
              <DayTicks
                t={t}
                title={title}
                week={week}
                done={doneFor(drill)}
                onToggle={(key) => toggleDay(drill.id, key)}
              />
              <DrillAction t={t} drill={drill} answers={answers} onRehearse={onRehearse} />
            </li>
          );
        })}
      </ol>
      <p className="rd-small rd-num" style={{ marginTop: 8 }} role="status">
        {t('weekDone', { count: total })}
      </p>
    </section>
  );
}
