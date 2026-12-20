import { usePairedTest } from '@/features/testing/paired/PairedContext';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useListeningTestDispatch, useListeningTestState } from '../context/ListeningTestContext';
import {
  createTestSession,
  getObjectiveStartErrorMessage,
  initializeTest,
  ObjectiveTestQuotaError,
} from '@/lib/testInitializer';
import { OBJECTIVE_QUOTA_QUERY_KEY } from '@/features/testing/shared/quota/useObjectiveTestQuota';
import { TestSession } from '@/features/testing/shared/services/TestSession';
import {
  getLearningActivityId,
  getRequestedTestMode,
} from '@/features/testing/shared/activityContext';
import { computeQuestionNumbers } from '../utils/questionProcessing';
import { calculateListeningTestResults } from '../utils/scoreCalculator';
import {
  objectiveRequest,
  serverScoringEnabled,
} from '@/features/testing/shared/services/objectiveTests';
import { refreshLearningPathAfterTest } from '@/services/adaptiveLearningService';
import { ANALYSIS_SCHEMA_VERSION } from '@/features/testing/shared/utils/resultEvidence';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useListeningTestStore } from '../../../store/useListeningTestStore';
import {
  LISTENING_REVIEW_SECONDS,
  getListeningExamEligibility,
  getListeningParts,
  getExamRemainingSeconds,
  getSessionTestMode,
  resolveNewAttemptMode,
} from '@/features/testing/shared/testMode';
import { useExamDeadline } from '@/features/testing/shared/hooks/useExamDeadline';
import { trackAppEvent } from '@/lib/tracking';
import { invalidateLearnerPracticeQueries, queryClient } from '@/lib/queryClient';

import { loadAudioDuration, recoverListeningExamTiming } from '../utils/examAudio';
import {
  withStoredMarks,
  withStoredTimeSpent,
} from '@/components/results/test-results-modal/resultStats';
import { listeningSubmitMetadata } from '@/features/testing/shared/services/objectiveSubmitMetadata';

function sectionsOf(testData) {
  if (Array.isArray(testData.content)) return testData.content;
  return testData.audio_url ? [testData] : [];
}

/** A finished test from before server marking: the answers marked again, under the marks it was given. */
function remarkedResult(questions, testData, session) {
  const result = calculateListeningTestResults(
    computeQuestionNumbers(questions),
    session.user_responses || {},
    sectionsOf(testData)
  );
  return withStoredMarks(result, session);
}

/**
 * A session that was just started counts as open while the URL still shows the
 * passage id. Loading the passage again at that point would discard the attempt.
 */
function isSessionAlreadyOpen(session, taskId, startedSessionIdRef) {
  if (!session) return false;
  if (session.id !== taskId) return session.id === startedSessionIdRef.current;
  startedSessionIdRef.current = null;
  return true;
}

export const useListeningTestLogic = ({ awardXP: awardXPFromPage, onResumeExpired } = {}) => {
  const paired = usePairedTest();
  const { id } = useParams();
  const navigate = useNavigate();
  const { session, answers, testData, questions, questionsWithNumbers, isFinished, activePart } =
    useListeningTestState();

  const { dispatch, ACTIONS, setAudioTimeRef } = useListeningTestDispatch();

  const { userProfile: currentUser, loading: authLoading } = useAuth();
  const [pendingAudioSeek, setPendingAudioSeek] = useState(null);
  const [selectedMode, setSelectedMode] = useState(() => getRequestedTestMode());
  const [examEligibility, setExamEligibility] = useState({ eligible: false, reason: '' });
  const [isStarting, setIsStarting] = useState(false);
  const startRequestIdRef = useRef(crypto.randomUUID());
  // Set when the server refuses a start because the free allowance is spent.
  const [limitQuota, setLimitQuota] = useState(null);
  const [examReview, setExamReview] = useState(false);
  const audioPlayerRef = useRef(null);
  const awardXP = awardXPFromPage || (async () => ({ success: false }));

  // In-flight guard: prevents re-entrant init when currentUser ref changes mid-flight
  const initializingRef = useRef(false);
  // Session that was just started, until the URL changes from the passage id to it
  const startedSessionIdRef = useRef(null);

  // Initialize Test
  useEffect(() => {
    const initializeTestInternal = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const taskId = id || urlParams.get('test-id');
      const viewResults =
        urlParams.get('view-results') === 'true' || urlParams.get('view_results') === 'true';
      const isRetake = urlParams.get('retake') === 'true';

      if (!taskId || authLoading) return;
      if (initializingRef.current) return; // Already in-flight — skip duplicate run

      // Skip re-init when URL just changed to match our current session
      // (e.g., after navigate from passage-ID to session-ID)
      if (isSessionAlreadyOpen(session, taskId, startedSessionIdRef)) return;

      initializingRef.current = true;

      // The store outlives the page, so an earlier test's error would still show
      dispatch({ type: ACTIONS.SET_ERROR, payload: null });
      dispatch({ type: ACTIONS.SET_LOADING, payload: true });

      try {
        let {
          testData,
          questions,
          session: existingSession,
          user,
        } = paired?.initial ||
        (await initializeTest({
          type: 'listening',
          id: taskId,
          isRetake,
          viewResults,
          user: currentUser, // Pass user to avoid redundant User.me()
        }));

        if (
          !paired &&
          existingSession &&
          getSessionTestMode(existingSession) === 'exam' &&
          !existingSession.is_completed &&
          !viewResults
        ) {
          existingSession = await recoverListeningExamTiming(existingSession, testData);
        }

        if (paired) dispatch({ type: ACTIONS.RESET_TEST });
        // 1. PREPARE STORE STATE (Validate or Reset)
        if (currentUser && existingSession) {
          // Resume Mode: Validate session ID to prevent data mixing
          dispatch({ type: ACTIONS.VALIDATE_SESSION, payload: existingSession.id });
        } else {
          // New Session or Guest: Ensure clean slate
          dispatch({ type: ACTIONS.RESET_TEST });
        }

        // 2. SET DATA (Always, after store is prepared)
        dispatch({
          type: ACTIONS.SET_TEST_DATA,
          payload: { passage: testData, questions: questions },
        });
        const eligibility = getListeningExamEligibility(testData, questions);
        setExamEligibility(eligibility);

        // 3. HANDLE USER SESSION
        if (currentUser) {
          // setCurrentUser removed as it's from auth context now

          if (existingSession) {
            dispatch({ type: ACTIONS.SET_SESSION, payload: existingSession });
            setSelectedMode(getSessionTestMode(existingSession));
            if (
              !paired &&
              getSessionTestMode(existingSession) === 'exam' &&
              !existingSession.is_completed &&
              !viewResults
            ) {
              const durations = existingSession.content_data?.audio_durations || [];
              const durationSeconds =
                Number(existingSession.content_data?.duration_seconds) ||
                existingSession.duration_minutes * 60;
              const remaining = getExamRemainingSeconds(existingSession, durationSeconds);
              const elapsed = Math.max(0, durationSeconds - remaining);
              const audioTotal = durations.reduce((total, value) => total + Number(value || 0), 0);
              if (elapsed >= audioTotal) {
                setExamReview(true);
                dispatch({
                  type: ACTIONS.SET_ACTIVE_PART,
                  payload: Math.max(0, durations.length - 1),
                });
              } else {
                let offset = elapsed;
                let partIndex = 0;
                while (partIndex < durations.length - 1 && offset >= durations[partIndex]) {
                  offset -= durations[partIndex];
                  partIndex += 1;
                }
                dispatch({ type: ACTIONS.SET_ACTIVE_PART, payload: partIndex });
                setPendingAudioSeek(offset);
              }
            }

            if (existingSession.user_responses) {
              dispatch({ type: ACTIONS.SET_ANSWERS_BULK, payload: existingSession.user_responses });
            }

            // Handle Completion/Review
            if (existingSession.is_completed || viewResults) {
              dispatch({ type: ACTIONS.FINISH_TEST });

              const results =
                testData.serverResult || remarkedResult(questions, testData, existingSession);
              const storedMetrics = existingSession.content_data || {};
              const hydratedResults = {
                ...withStoredTimeSpent(results, existingSession),
                responseDetails: storedMetrics.responseDetails || results.responseDetails,
                answerChangeCounts: storedMetrics.answerChangeCounts || {},
                durationMinutes: existingSession.duration_minutes || null,
              };

              dispatch({ type: ACTIONS.SET_CORRECT_ANSWERS_MAP, payload: results.answersMap });
              dispatch({ type: ACTIONS.SET_RESULTS, payload: hydratedResults });

              // Only show modal if EXPLICITLY requested via URL
              if (viewResults) {
                dispatch({ type: ACTIONS.SHOW_RESULTS_MODAL, payload: true });
              } else {
                // Ensure modal is closed when just reviewing
                dispatch({ type: ACTIONS.SHOW_RESULTS_MODAL, payload: false });
              }
            }

            // Restore Audio
            if (
              getSessionTestMode(existingSession) !== 'exam' &&
              existingSession.content_data?.audio_current_time &&
              !existingSession.is_completed
            ) {
              setPendingAudioSeek(existingSession.content_data.audio_current_time);
            }

            // Restore Time
            if (
              getSessionTestMode(existingSession) !== 'exam' &&
              existingSession.content_data?.time_remaining !== undefined &&
              !existingSession.is_completed
            ) {
              dispatch({
                type: ACTIONS.SET_TIME,
                payload: existingSession.content_data.time_remaining,
              });
            }

            // Redirect if needed
            if (
              !paired &&
              !existingSession.is_completed &&
              !location.pathname.includes(existingSession.id)
            ) {
              navigate(`/listening-test/${existingSession.id}`, { replace: true });
            }
          } else {
            dispatch({ type: ACTIONS.SET_SESSION, payload: null });
            const preferredMode = resolveNewAttemptMode({
              search: window.location.search,
              settings: user.settings,
            });
            setSelectedMode(
              preferredMode === 'exam' && !eligibility.eligible ? 'practice' : preferredMode
            );
          }
        }
      } catch (error) {
        console.error('Error initializing test:', error);
        dispatch({ type: ACTIONS.SET_ERROR, payload: error.message });
      } finally {
        dispatch({ type: ACTIONS.SET_LOADING, payload: false });
        initializingRef.current = false;
      }
    };

    initializeTestInternal();
    // By user id, not object: returning to the tab refreshes the profile, and a
    // reload then would undo the mode the learner had just chosen.
  }, [id, dispatch, ACTIONS, navigate, authLoading, currentUser?.id, session?.id]);

  // Handle Pending Audio Seek (for session restore)
  useEffect(() => {
    if (pendingAudioSeek !== null && audioPlayerRef.current) {
      const timer = setTimeout(() => {
        if (audioPlayerRef.current) {
          audioPlayerRef.current.seek(pendingAudioSeek);
          setAudioTimeRef(pendingAudioSeek);
          // Also start playing after seeking
          audioPlayerRef.current.play();
        }
        setPendingAudioSeek(null);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [pendingAudioSeek, setAudioTimeRef]);

  // Handle Initial Auto-Play on Test Load (not part change)
  const hasAutoPlayedRef = useRef(false);
  useEffect(() => {
    // Only trigger once per test load
    if (paired || hasAutoPlayedRef.current) return;
    if (!testData || !session || isFinished) return;

    const params = new URLSearchParams(window.location.search);
    const isViewResults =
      params.get('view-results') === 'true' || params.get('view_results') === 'true';

    if (isViewResults) return;

    // Use a slightly longer buffer to ensure component is fully mounted and ref is stable
    const timer = setTimeout(() => {
      if (audioPlayerRef.current && !isFinished && !hasAutoPlayedRef.current) {
        audioPlayerRef.current.play();
        hasAutoPlayedRef.current = true;
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [testData, session, isFinished]);

  // Handle Auto-Play on Part/Tab Change
  const prevActivePartRef = useRef(activePart);
  useEffect(() => {
    // Skip if this is the initial render (no previous part)
    if (paired || prevActivePartRef.current === activePart) return;

    // Update the previous part ref
    prevActivePartRef.current = activePart;

    // Don't auto-play if test is finished or we're viewing results
    if (!session || isFinished || examReview) return;

    const params = new URLSearchParams(window.location.search);
    const isViewResults =
      params.get('view-results') === 'true' || params.get('view_results') === 'true';
    if (isViewResults) return;

    // Wait for the new audio to load, then auto-play
    const timer = setTimeout(() => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.play();
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [activePart, session, isFinished, examReview]);

  // Reset auto-play flag on retake (when session changes to a new one)
  useEffect(() => {
    if (!session) {
      hasAutoPlayedRef.current = false;
    }
  }, [session]);

  // Handlers
  const toggleFlag = useCallback(
    (id) => {
      dispatch({ type: ACTIONS.TOGGLE_FLAG, payload: id });
    },
    [dispatch, ACTIONS.TOGGLE_FLAG]
  );

  const handleAnswerChange = useCallback(
    (questionId, value) => {
      dispatch({ type: ACTIONS.SET_ANSWER, payload: { id: questionId, value } });
    },
    [dispatch, ACTIONS.SET_ANSWER]
  );

  const handleMultiSelectChange = useCallback(
    (questionId, optionValue, isChecked, limit = null) => {
      const currentAnswers = answers[questionId] || [];
      const ansArray = Array.isArray(currentAnswers) ? currentAnswers : [currentAnswers];

      if (isChecked) {
        if (ansArray.includes(optionValue)) return;
        if (limit !== null && ansArray.length >= limit) return;
        dispatch({
          type: ACTIONS.SET_ANSWER,
          payload: { id: questionId, value: [...ansArray, optionValue] },
        });
      } else {
        dispatch({
          type: ACTIONS.SET_ANSWER,
          payload: { id: questionId, value: ansArray.filter((a) => a !== optionValue) },
        });
      }
    },
    [answers, dispatch, ACTIONS.SET_ANSWER]
  );

  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    dispatch({ type: ACTIONS.SET_SUBMITTING, payload: true });

    try {
      if (paired) {
        await paired.submit(useListeningTestStore.getState().answers);
        return;
      }
      // Stop the audio playback when test is submitted
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }

      const submissionState = useListeningTestStore.getState();
      const serverSubmission = serverScoringEnabled()
        ? await objectiveRequest('submit', {
            sessionId: session.id,
            answers: submissionState.answers,
            metadata: listeningSubmitMetadata(submissionState),
          })
        : null;
      const results =
        serverSubmission?.result ||
        calculateListeningTestResults(
          questionsWithNumbers,
          answers,
          Array.isArray(testData?.content)
            ? testData.content
            : testData?.audio_url
              ? [testData]
              : [],
          submissionState.flaggedQuestions
        );
      if (serverSubmission?.snapshot)
        dispatch({
          type: ACTIONS.SET_TEST_DATA,
          payload: {
            passage: serverSubmission.snapshot.testData,
            questions: serverSubmission.snapshot.questions,
          },
        });

      dispatch({ type: ACTIONS.SET_CORRECT_ANSWERS_MAP, payload: results.answersMap });
      dispatch({ type: ACTIONS.SET_RESULTS, payload: results });

      if (session) {
        // Calculate duration and enhanced metrics for Listening
        const durationMins = session.duration_minutes || 40; // Listening is typically ~40mins
        const finalTimeRemaining = submissionState.timeRemaining || 0;

        const actualTimeSpentSeconds = Math.max(1, durationMins * 60 - finalTimeRemaining);
        const actualTimeSpentMinutes = Math.max(1, Math.floor(actualTimeSpentSeconds / 60));

        dispatch({
          type: ACTIONS.SET_RESULTS,
          payload: {
            ...results,
            durationMinutes: actualTimeSpentMinutes,
          },
        });

        const didComplete = serverSubmission
          ? serverSubmission.completedNow
          : await TestSession.complete(session.id, {
              score: results.bandScore,
              completed_at: new Date().toISOString(),
              duration_minutes: actualTimeSpentMinutes,
              actual_duration_seconds: actualTimeSpentSeconds,
              user_responses: answers || {},
              content_data: {
                ...session.content_data,
                analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
                // Core metrics
                correctAnswersMap: results.answersMap || {},
                responseDetails: results.responseDetails || [],
                totalQuestions: results.totalQuestions || 40,
                correctAnswers: results.correctAnswers || 0,
                percentage: results.percentage || 0,
                savedAnswers: answers || {},
                sectionStats: results.sectionStats || [],
                typeStats: results.typeStats || {},
                // Listening audio controls pace; only total elapsed time is measured.
                timeMetrics: { totalTimeSpent: actualTimeSpentSeconds },
                errorPatterns: results.errorPatterns || {},
              },
            });

        const { removeFromCache } = await import('@/lib/apiCache');
        removeFromCache('listening-tests-list');
        if (didComplete) invalidateLearnerPracticeQueries();

        if (didComplete) {
          trackAppEvent('test_completed', {
            test_type: 'listening',
            test_mode: getSessionTestMode(session),
            overall_band: results.bandScore,
          });
          try {
            await awardXP(results.correctAnswers, questions.length, {
              updateStreak: false,
              actionKey: `listening-test:${session.id}`,
            });
          } catch (e) {
            console.error('XP Error', e);
          }
          refreshLearningPathAfterTest(
            session.user_id || currentUser?.id,
            'listening',
            results.bandScore
          ).catch((refreshError) => {
            if (refreshError?.status !== 403) {
              console.warn(
                'Listening: learning path refresh failed:',
                refreshError?.message || refreshError
              );
            }
          });
        }
      }

      dispatch({ type: ACTIONS.FINISH_TEST });
      dispatch({ type: ACTIONS.SHOW_RESULTS_MODAL, payload: true });
    } catch (error) {
      console.error('Error submitting listening test:', error);
    } finally {
      dispatch({ type: ACTIONS.SET_SUBMITTING, payload: false });
      submittingRef.current = false;
    }
  };

  const handleStartTest = useCallback(
    async (requestedMode) => {
      if (!testData || !currentUser || session || isStarting) return;
      const testMode = requestedMode === 'exam' && examEligibility.eligible ? 'exam' : 'practice';
      setIsStarting(true);
      dispatch({ type: ACTIONS.SET_ERROR, payload: null });
      try {
        const parts = getListeningParts(testData);
        const audioDurations =
          testMode === 'exam'
            ? await Promise.all(
                parts.map((part) => loadAudioDuration(part.audio_url || part.audioUrl))
              )
            : [];
        const durationSeconds =
          testMode === 'exam'
            ? audioDurations.reduce((total, value) => total + value, 0) + LISTENING_REVIEW_SECONDS
            : 40 * 60;
        const newSession = await createTestSession({
          passageId: testData.id,
          type: 'listening',
          testMode,
          durationSeconds,
          learningPathActivityId: getLearningActivityId(),
          audioDurations,
          requestId: startRequestIdRef.current,
        });
        startedSessionIdRef.current = newSession.id;
        dispatch({ type: ACTIONS.RESET_TEST });
        dispatch({ type: ACTIONS.SET_SESSION, payload: newSession });
        if (testMode === 'exam') {
          dispatch({ type: ACTIONS.SET_TIME, payload: durationSeconds });
        }
        setSelectedMode(testMode);
        setExamReview(false);
        const { removeFromCache } = await import('@/lib/apiCache');
        removeFromCache('listening-tests-list');
        navigate(`/listening-test/${newSession.id}`, { replace: true });
      } catch (startError) {
        console.error('Failed to start listening test:', startError);
        if (startError instanceof ObjectiveTestQuotaError) {
          setLimitQuota(startError.quota);
          // The library's allowance strip was stale; refresh it for when they go back.
          queryClient.invalidateQueries({ queryKey: [OBJECTIVE_QUOTA_QUERY_KEY] });
        }
        dispatch({
          type: ACTIONS.SET_ERROR,
          payload: getObjectiveStartErrorMessage(startError, 'listening'),
        });
      } finally {
        setIsStarting(false);
      }
    },
    [
      testData,
      currentUser,
      session,
      isStarting,
      examEligibility.eligible,
      dispatch,
      ACTIONS,
      navigate,
    ]
  );

  const examDurationSeconds =
    Number(session?.content_data?.duration_seconds) || session?.duration_minutes * 60 || 40 * 60;
  useExamDeadline({
    session,
    isFinished,
    durationSeconds: examDurationSeconds,
    onTick: useCallback(
      (remaining) => {
        dispatch({ type: ACTIONS.SET_TIME, payload: remaining });
        const reviewSeconds =
          Number(session?.content_data?.review_seconds) || LISTENING_REVIEW_SECONDS;
        setExamReview(remaining <= reviewSeconds);
      },
      [dispatch, ACTIONS.SET_TIME, session?.content_data?.review_seconds]
    ),
    onExpire: handleSubmit,
    onResumeExpired,
  });

  const handleExamAudioEnded = useCallback(() => {
    if (paired || getSessionTestMode(session) !== 'exam') return;
    if (activePart < getListeningParts(testData).length - 1) {
      dispatch({ type: ACTIONS.SET_ACTIVE_PART, payload: activePart + 1 });
    } else {
      setExamReview(true);
    }
  }, [session, activePart, testData, dispatch, ACTIONS.SET_ACTIVE_PART]);

  return {
    // State
    audioPlayerRef,
    currentUser,
    testMode: session ? getSessionTestMode(session) : selectedMode,
    selectedMode,
    setSelectedMode,
    examEligibility,
    isAwaitingStart: Boolean(testData && currentUser && !session),
    isStarting,
    limitQuota,
    examReview,
    // Handlers
    toggleFlag,
    handleAnswerChange,
    handleMultiSelectChange,
    handleSubmit,
    handleStartTest,
    handleExamAudioEnded,
  };
};
