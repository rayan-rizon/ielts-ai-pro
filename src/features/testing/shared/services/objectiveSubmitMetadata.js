/**
 * What a server-graded Reading or Listening submit sends beside the answers.
 * Flags travel as a plain list: a Set would arrive as {} and the server would
 * record them as unknown.
 */
const flaggedIds = (flagged) => Array.from(flagged || []);

export function readingSubmitMetadata(state, passageTimes, flaggedQuestions) {
  return {
    time_remaining: state.timeRemaining,
    highlights: state.highlights,
    notes: state.notes,
    answerChangeCounts: state.answerChangeCounts,
    passageTimes,
    flaggedQuestions: flaggedIds(flaggedQuestions),
  };
}

export function listeningSubmitMetadata(state) {
  return {
    time_remaining: state.timeRemaining,
    flaggedQuestions: flaggedIds(state.flaggedQuestions),
  };
}
