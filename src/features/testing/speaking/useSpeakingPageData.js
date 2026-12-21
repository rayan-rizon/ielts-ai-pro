import { libraryFields, useCachedLibrary } from '../shared/services/useCachedLibrary';
import { fetchSpeakingData } from './speakingDataService';

const EMPTY = {
  passages: [],
  sessions: [],
  testCounts: {},
  questionCounts: {},
  durations: {},
};

export function useSpeakingPageData(userData, authLoading) {
  const { data, ...status } = useCachedLibrary({
    name: 'speaking',
    userData,
    authLoading,
    fetchPage: fetchSpeakingData,
  });
  return { speakingData: data, ...status, ...libraryFields(data, EMPTY) };
}
