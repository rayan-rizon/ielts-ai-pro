import { useCallback, useState } from 'react';
import { callEdgeFunction } from '@/utils/api';

/**
 * Band 7 and 8 versions of the learner's answers. Each is asked for once while
 * the report is open, so going back to an answer needs no request; a failed one
 * is only sent again when the learner asks.
 */
export function useSpeakingComparison({ sessionId, language }) {
  const [replies, setReplies] = useState({});
  const [asked] = useState(() => new Set());
  const keyOf = useCallback(
    (index, band) => JSON.stringify([sessionId, language, index, band]),
    [sessionId, language]
  );

  const send = useCallback(
    (index, band) => {
      const key = keyOf(index, band);
      const keep = (reply) => setReplies((current) => ({ ...current, [key]: reply }));
      asked.add(key);
      keep(undefined);
      callEdgeFunction('speaking-report-assist', {
        sessionId,
        band,
        index,
        language,
        operation: 'model',
      })
        .then((reply) => keep({ data: reply.data }))
        .catch(() => keep({ failed: true }));
    },
    [asked, keyOf, sessionId, language]
  );

  const load = useCallback(
    (index, band) => {
      if (!asked.has(keyOf(index, band))) send(index, band);
    },
    [asked, keyOf, send]
  );

  return { reply: (index, band) => replies[keyOf(index, band)] ?? null, load, retry: send };
}
