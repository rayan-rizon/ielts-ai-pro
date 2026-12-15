/**
 * Saves a Reading attempt when the learner leaves it.
 *
 * A finished test is left alone: rewriting content_data from the copy loaded at
 * the start used to wipe the saved result (54 Reading results in 30 days). An
 * unfinished one goes through the autosave first, which also updates the server
 * copy, then keeps the timer, highlights and notes for resuming.
 */
export async function saveReadingExit({ client, session, answers, state, isFinished, saveNow }) {
  if (isFinished || !session?.id) return;
  await saveNow?.();
  await client
    .from('test_sessions')
    .update({
      user_responses: answers,
      content_data: {
        ...session.content_data,
        time_remaining: state.timeRemaining,
        highlights: state.highlights,
        notes: state.notes,
        last_saved_at: new Date().toISOString(),
      },
    })
    .eq('id', session.id)
    .eq('is_completed', false);
}
