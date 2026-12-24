import { useState } from 'react';
import { useWritingTestStore } from '../../store/useWritingTestStore';
import { combinedWritingBand } from '../../utils/writingReportModel';

/**
 * What the desk shows: both tasks together, or the one that is open. It is kept
 * above the desk, which is taken down while a task's translation loads. Changing
 * the task anywhere else on the page leaves the "both" view.
 */
export function useDeskView({ feedbacks, taskType }) {
  const compositeTasks = useWritingTestStore((state) => state.compositeTasks);
  const switchTask = useWritingTestStore((state) => state.switchTaskFull);
  const canSwitch = ['Task 1', 'Task 2'].every((type) => compositeTasks?.[type]);
  const canCombine = canSwitch && combinedWritingBand(feedbacks) !== null;
  const [state, setState] = useState({ bothFrom: taskType, start: null });
  const both = canCombine && state.bothFrom === taskType;
  const start = state.start?.type === taskType ? state.start.index : undefined;

  const change = (id, index) => {
    if (id === 'both') return setState({ bothFrom: taskType, start: null });
    setState({ bothFrom: null, start: { type: id, index } });
    return id === taskType ? undefined : switchTask(id);
  };
  return { view: { both, start }, canCombine, change };
}
