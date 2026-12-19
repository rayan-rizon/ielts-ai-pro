import { useMemo } from 'react';
import { buildListeningTraps } from '../utils/listeningTraps';

const NO_TRAPS = [];

/** The test's traps once it is finished; none while the learner is answering. */
export function useListeningTrapList({ isFinished, testData, sections, correctAnswersMap }) {
  const testId = testData?.id;
  return useMemo(
    () => (isFinished ? buildListeningTraps({ testId, sections, correctAnswersMap }) : NO_TRAPS),
    [isFinished, testId, sections, correctAnswersMap]
  );
}
