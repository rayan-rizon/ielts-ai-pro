import { useCallback, useEffect, useState } from 'react';
import { institutionRequest } from './institutions';

// A failed claim must not hide the panel: the owner just sees the empty state.
async function claimRequest() {
  try {
    return await institutionRequest('claim_request');
  } catch {
    return null;
  }
}

// The institutions this account can open. On the first visit after a self-serve request, an
// owner with none yet turns the confirmed request into their institution.
export function useInstitutionList(isAdmin) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setError('');
      let listed = await institutionRequest('list');
      if (!isAdmin && !listed?.institutions?.length) {
        const claim = await claimRequest();
        if (claim?.claimed) listed = await institutionRequest('list');
      }
      setData(listed);
    } catch (e) {
      setError(e.message);
    }
  }, [isAdmin]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, load };
}
