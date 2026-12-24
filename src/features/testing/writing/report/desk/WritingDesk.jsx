import '@/features/testing/report-desk/reportDesk.css';
import React, { useRef } from 'react';
import { bandText } from '@/features/testing/report-desk/deskModel';
import { deskT } from '@/features/testing/report-desk/deskStrings';
import { useNarrow } from '@/features/testing/report-desk/deskHooks';
import { buildMistakeGroups, combinedWritingBand } from '../../utils/writingReportModel';
import { BothTasks } from './BothTasks';
import { OneTask } from './OneTask';

function TaskTabs({ t, tabs, active, onChoose }) {
  return (
    <div className="rd-tasks" role="group" aria-label={t('tabsLabel')}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={tab.id === active}
          onClick={() => onChoose(tab.id)}
        >
          <b className="rd-num">{bandText(tab.band)}</b>
          <span>
            {tab.label}
            <small>{tab.note}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

/** The width under which `reportDesk.css` puts the essay and its fixes in one column. */
const ONE_COLUMN = 860;

const marksIn = (feedback) =>
  buildMistakeGroups(feedback).reduce((sum, group) => sum + group.items.length, 0);

/** The Writing report on every screen size: one task, or both when both have been marked. */
export function WritingDesk({ language, feedbacks, desk, ...task }) {
  const t = deskT(language);
  const root = useRef(null);
  const narrow = useNarrow(root, ONE_COLUMN);
  const { taskType } = task.content;
  const { view, change } = desk;
  const band = desk.canCombine ? combinedWritingBand(feedbacks) : null;
  const active = view.both ? 'both' : taskType;
  const noteFor = (type) => t('toFixCount', { count: marksIn(feedbacks[type]) });
  return (
    <div className="rdesk" ref={root}>
      {band !== null && (
        <TaskTabs
          t={t}
          active={active}
          onChoose={change}
          tabs={[
            { id: 'both', band, label: t('statBoth'), note: t('weightBand') },
            {
              id: 'Task 1',
              band: feedbacks['Task 1'].overallBand,
              label: t('task1'),
              note: noteFor('Task 1'),
            },
            {
              id: 'Task 2',
              band: feedbacks['Task 2'].overallBand,
              label: t('task2'),
              note: noteFor('Task 2'),
            },
          ]}
        />
      )}
      {view.both ? (
        <BothTasks
          t={t}
          feedbacks={feedbacks}
          band={band}
          sessionId={task.sessionId}
          onOpen={change}
        />
      ) : (
        <OneTask
          key={`${task.sessionId}|${taskType}|${task.feedback.generatedAt}`}
          t={t}
          bothMarked={band !== null}
          start={view.start}
          narrow={narrow}
          {...task}
        />
      )}
      <p className="rd-small">{t('disclaimer')}</p>
    </div>
  );
}
