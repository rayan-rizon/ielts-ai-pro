import { libraryFields, useCachedLibrary } from '../shared/services/useCachedLibrary';
import { fetchWritingData } from './writingDataService';

const EMPTY = {
  passages: [],
  sessions: [],
  testCounts: {},
  durations: {},
  wordLimits: {},
};

export function useWritingData(userData, authLoading) {
  const { data, ...status } = useCachedLibrary({
    name: 'writing',
    userData,
    authLoading,
    fetchPage: fetchWritingData,
  });
  return { writingData: data, ...status, ...libraryFields(data, EMPTY) };
}
