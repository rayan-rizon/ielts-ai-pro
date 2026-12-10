import { useEffect, useRef, useState } from 'react';
import { institutionRequest } from './institutions';

const QUOTE_DELAY_MS = 400;

function requestQuote({ institutionId, purchase, requestId, renewKey }) {
  return institutionRequest('quote', {
    institution_id: institutionId,
    ...purchase,
    request_id: requestId,
    ...(renewKey ? { renew_seat_ids: renewKey.split(',') } : {}),
  });
}

// Prices the current seat order while the owner edits it, so the total is always on screen.
// Only the latest request may write: a slow answer for 10 seats never replaces the one for 25.
export function useLiveQuote({ institutionId, purchase, requestId, renewIds = [], enabled }) {
  const [state, setState] = useState({ quote: null, quoting: false, error: '' });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);
  const renewKey = renewIds.join(',');

  useEffect(() => {
    const ticket = ++latest.current;
    const active = enabled && institutionId;
    // Keep the last price on screen while the new one loads, so the number moves instead of blinking.
    setState((prev) => ({
      quote: active ? prev.quote : null,
      quoting: Boolean(active),
      error: '',
    }));
    if (!active) return undefined;
    const settle = (next) => ticket === latest.current && setState({ quoting: false, ...next });
    const timer = setTimeout(() => {
      requestQuote({ institutionId, purchase, requestId, renewKey })
        .then((quote) => settle({ quote, error: '' }))
        .catch((e) =>
          settle({ quote: null, error: e.message || 'We could not price this order.' })
        );
    }, QUOTE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, institutionId, purchase, requestId, renewKey, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
