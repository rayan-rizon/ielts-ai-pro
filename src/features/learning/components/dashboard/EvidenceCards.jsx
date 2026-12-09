import React from 'react';
import { Gauge } from 'lucide-react';
import { Empty } from '@/features/dashboard/components/primitives';
import { CardHeader, PlanCard, StepRow } from './PlanCard';
import { formatSkill, getModuleStyle, getPrioritiesList } from './dashboardUtils';

const SMALL_BUTTON =
  'h-7 shrink-0 rounded-lg border border-[#e4e2f0] bg-white px-2.5 text-[11px] font-semibold text-slate-700 transition-all duration-150 hover:border-[#5a63df]/35 hover:text-[#5a63df] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-[#b8bdff]';

const STATE = {
  'Confirmed focus': {
    label: 'Needs work',
    text: 'text-amber-700 dark:text-amber-300',
    tone: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200',
  },
  'Review due': {
    label: 'Review',
    text: 'text-emerald-700 dark:text-emerald-300',
    tone: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
  'Needs more results': {
    label: 'Needs more results',
    tone: 'bg-[#f4f3fb] text-slate-600 dark:bg-white/[0.07] dark:text-slate-300',
  },
};

/**
 * A focus skill as a status, not a number. The model's mastery value is a
 * probability, not a share of correct answers, so printing it as "1%" next to
 * thousands of answers read as a scoring bug.
 */
function SkillRow({ skill, onStart, index, last }) {
  const style = getModuleStyle(skill.module);
  const state = STATE[skill.kind] || STATE['Needs more results'];
  const name = formatSkill(skill.skill_code);
  const sub = `${style.label} · ${state.label}`;

  return (
    <StepRow
      marker={index + 1}
      title={name}
      sub={sub}
      subTone={state.text}
      active={index === 0}
      last={last}
      action={
        <button
          type="button"
          className={SMALL_BUTTON}
          aria-label={`Practise ${name}, ${state.label.toLowerCase()}`}
          onClick={() =>
            onStart({
              module: skill.module,
              activity_type: 'targeted_drill',
              title: `${style.label}: ${name.toLowerCase()} practice`,
              skill_targets: [skill.skill_code],
              routing: { route: skill.module, mode: 'practice', skill: skill.skill_code },
              requested_mode: 'practice',
            })
          }
        >
          Practise
        </button>
      }
    />
  );
}

/** The skills costing the most band, each one a single tap from practice. */
export function FocusSkillsCard({ evidence, onStart }) {
  const priorities = getPrioritiesList(evidence);
  const due = evidence?.due_reviews?.length;

  return (
    <PlanCard aria-label="What to improve" className="gap-1">
      <CardHeader title="What to improve" aside={due ? `${due} reviews due` : null} />
      {priorities.length === 0 ? (
        <Empty
          icon={Gauge}
          title="No focus skills yet"
          message="Complete scored practice and your weakest skills appear here."
        />
      ) : (
        <ul className="mt-2 flex flex-1 flex-col">
          {priorities.map((skill, index) => (
            <SkillRow
              key={`${skill.module}-${skill.skill_code}`}
              skill={skill}
              index={index}
              last={index === priorities.length - 1}
              onStart={onStart}
            />
          ))}
        </ul>
      )}
    </PlanCard>
  );
}
