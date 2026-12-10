import { useEffect, useRef, useState } from 'react';
import { institutionRequest } from './institutions';

const QUOTE_DELAY_MS = 400;

// 'price' only computes the price; the order is created at checkout.
function requestQuote({ institutionId, purchase }) {
  return institutionRequest('price', { institution_id: institutionId, ...purchase });
}

// Prices the current seat order while the owner edits it, so the total is always on screen.
// Only the latest request may write: a slow answer for 10 seats never replaces the one for 25.
export function useLiveQuote({ institutionId, purchase, enabled }) {
  const [state, setState] = useState({ quote: null, quoting: false, error: '' });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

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
      requestQuote({ institutionId, purchase })
        .then((quote) => settle({ quote, error: '' }))
        .catch((e) =>
          settle({ quote: null, error: e.message || 'We could not price this order.' })
        );
    }, QUOTE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, institutionId, purchase, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
