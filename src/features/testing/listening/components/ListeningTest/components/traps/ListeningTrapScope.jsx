import React from 'react';
import { ListeningTrapProvider } from '../../context/ListeningTrapContext';
import { useListeningTrapList } from '../../hooks/useListeningTrapList';
import ListeningTrapWalkthrough from './ListeningTrapWalkthrough';

/**
 * Trap review for a finished listening test: works out the test's traps,
 * shares them with the result card, the paper and the answer sheet, and hosts
 * the phone walkthrough. While the test is in progress it adds nothing.
 */
export default function ListeningTrapScope({ state, nav, isMobile, children }) {
  const traps = useListeningTrapList({
    isFinished: state.isFinished,
    testData: state.testData,
    sections: nav.displaySections,
    correctAnswersMap: state.correctAnswersMap,
  });

  return (
    <ListeningTrapProvider
      traps={traps}
      isMobile={isMobile}
      onNavigateToQuestion={nav.handleNavigateToQuestion}
    >
      {children}
      <ListeningTrapWalkthrough />
    </ListeningTrapProvider>
  );
}
