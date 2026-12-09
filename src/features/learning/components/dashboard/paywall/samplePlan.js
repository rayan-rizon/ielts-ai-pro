import { useMemo, useState } from 'react';
import { dateKey } from '../dashboardUtils';
import { findNextByDate } from '../runwayModel';
import { taskKey } from '../studyPlanModel';

/**
 * A believable four-week plan for the upgrade preview, shaped exactly like the
 * data the real Study plan renders, so the preview uses the real components.
 */
const SESSIONS = [
  ['reading', 'Reading: True / False / Not Given', 25],
  ['writing', 'Writing Task 2: coherence drill', 35],
  ['listening', 'Listening Section 2: map labelling', 30],
  ['speaking', 'Speaking Part 2: cue card fluency', 25],
  ['reading', 'Reading: matching headings, timed', 30],
  ['writing', 'Writing Task 1: describing trends', 40],
  ['listening', 'Listening: distractor review', 30],
  ['speaking', 'Speaking Part 3: extending answers', 25],
];

// Monday, Wednesday and Saturday: three sessions a week keeps the example calm.
const STUDY_WEEKDAYS = new Set([1, 3, 6]);

const STAGES = [
  ['Fix weak spots', 0, 13],
  ['Practise with a timer', 14, 20],
  ['Full mock tests', 21, 27],
];

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const shortDate = (date) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function buildSamplePlan(daysLeft) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  // The learner's real exam date when they have one; a 28-day sample otherwise.
  const examIn = Number(daysLeft) > 0 ? Number(daysLeft) : 28;
  const span = Math.min(30, Math.max(14, examIn + 1));
  let next = 0;

  const planDays = Array.from({ length: span }, (_, offset) => {
    const date = addDays(today, offset);
    const key = dateKey(date);
    const isExamDay = offset === examIn;
    const studies = !isExamDay && STUDY_WEEKDAYS.has(date.getDay());
    const tasks = [];
    if (studies) {
      const [module, title, minutes] = SESSIONS[next % SESSIONS.length];
      next += 1;
      tasks.push({
        activity_key: `sample-${key}`,
        title,
        module,
        estimated_time: minutes,
        scheduled_date: key,
        is_completed: false,
      });
    }
    return { dateKey: key, date, capacity: studies ? 40 : 0, inPlan: true, isExamDay, tasks };
  });

  const phases = STAGES.map(([shortName, from, to], index) => {
    const start = addDays(today, Math.min(from, span - 2));
    const end = addDays(today, Math.min(to, span - 2));
    return {
      key: `stage-${index}`,
      title: shortName,
      shortName,
      start_date: dateKey(start),
      end_date: dateKey(end),
      dateRange: `${shortDate(start)} – ${shortDate(end)}`,
      status: index === 0 ? 'In Progress' : 'Not Started',
      progressPercent: 0,
    };
  });

  return { planDays, phases, daysLeft: examIn, examDate: dateKey(addDays(today, examIn)) };
}

export const SAMPLE_FOCUS_SKILLS = [
  { name: 'Coherence and cohesion', module: 'Writing', state: 'Needs work' },
  { name: 'True / False / Not Given', module: 'Reading', state: 'Needs work' },
  { name: 'Part 2 fluency', module: 'Speaking', state: 'Review' },
  { name: 'Map labelling', module: 'Listening', state: 'Review' },
];

/**
 * The upgrade preview is the real Study plan, drawn with a sample plan: the same
 * runway, week calendar and cards a learner gets after upgrading. Building it
 * from the real components keeps the preview honest as the page changes.
 */
export function useSamplePlan(daysLeft) {
  const sample = useMemo(() => buildSamplePlan(daysLeft), [daysLeft]);
  const firstTask = findNextByDate(sample.planDays);
  const [selectedKey, setSelectedKey] = useState(() => taskKey(firstTask));
  return {
    ...sample,
    nextKey: taskKey(firstTask),
    selectedKey,
    select: (task) => setSelectedKey(taskKey(task)),
  };
}
