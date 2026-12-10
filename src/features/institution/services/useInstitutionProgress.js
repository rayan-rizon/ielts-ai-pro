import { useCallback, useEffect, useRef, useState } from 'react';
import { institutionRequest } from './institutions';

const EMPTY = { batches: [], students: [] };
const list = (value) => (Array.isArray(value) ? value : []);
const normalize = (result) => ({
  batches: list(result?.batches),
  students: list(result?.students),
});

// Batches and per-student progress for one institution. `reload` after any change.
export function useInstitutionProgress(institutionId) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    try {
      const result = await institutionRequest('progress', { institution_id: institutionId });
      if (ticket === latest.current) {
        setData(normalize(result));
        setError('');
      }
    } catch (e) {
      if (ticket === latest.current) setError(e.message || 'Progress could not load');
    }
  }, [institutionId]);

  useEffect(() => {
    setData(null);
    reload();
  }, [reload]);

  return { data: data || EMPTY, loaded: data !== null, error, reload };
}
