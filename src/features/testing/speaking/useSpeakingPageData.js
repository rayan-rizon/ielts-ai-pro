import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchSpeakingData } from './speakingDataService';

function getUserDataId(userData) {
  return userData ? userData.id : undefined;
}

function getNextPage(speakingData) {
  return speakingData ? (speakingData.currentPage || 1) + 1 : 2;
}

async function loadInitialData(userData, speakingData, setSpeakingData, setIsLoading) {
  if (!speakingData) setIsLoading(true);
  try {
    const data = await fetchSpeakingData(userData, 1, 32);
    setSpeakingData(data);
  } catch (err) {
    console.error('Error loading speaking data:', err);
  } finally {
    setIsLoading(false);
  }
}

async function loadMoreData(userData, speakingData, setSpeakingData, setIsLoadingMore) {
  setIsLoadingMore(true);
  try {
    const nextPage = getNextPage(speakingData);
    const more = await fetchSpeakingData(userData, nextPage, 32, speakingData);
    setSpeakingData(more);
  } catch (err) {
    console.error('Error loading more speaking tests:', err);
  } finally {
    setIsLoadingMore(false);
  }
}

function getSpeakingDataProperties(speakingData) {
  if (!speakingData) {
    return { passages: [], sessions: [], testCounts: {}, questionCounts: {}, durations: {} };
  }
  return {
    passages: speakingData.passages || [],
    sessions: speakingData.sessions || [],
    testCounts: speakingData.testCounts || {},
    questionCounts: speakingData.questionCounts || {},
    durations: speakingData.durations || {},
  };
}

export function useSpeakingPageData(userData, authLoading) {
  const [speakingData, setSpeakingData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // The learner the list was last requested for. Auth hands out a new profile
  // object for the same learner while the first load is still running; keying
  // on the id, not on the loaded data, keeps that from starting a second load.
  const requestedFor = useRef(null);

  // Initial load — waits for auth
  const userId = getUserDataId(userData);
  useEffect(() => {
    if (authLoading) return;
    if (requestedFor.current === (userId ?? null)) return;
    requestedFor.current = userId ?? null;
    loadInitialData(userData, speakingData, setSpeakingData, setIsLoading);
    // userData and speakingData are read for this learner's first load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, authLoading]);

  const handleLoadMore = useCallback(() => {
    const hasMore = speakingData ? speakingData.hasMore : false;
    if (isLoadingMore) return;
    if (!hasMore) return;
    loadMoreData(userData, speakingData, setSpeakingData, setIsLoadingMore);
  }, [isLoadingMore, speakingData, userData]);

  const props = getSpeakingDataProperties(speakingData);

  return {
    speakingData,
    isLoading,
    isLoadingMore,
    handleLoadMore,
    ...props,
  };
}
