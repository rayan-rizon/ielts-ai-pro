import { useCallback, useEffect, useState } from 'react';
import { institutionRequest } from './institutions';

export const TRX_PATTERN = /^[A-Z0-9]{8,12}$/;
export const PHONE_PATTERN = /^01[3-9]\d{8}$/;

export const cleanReference = (value) =>
  String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
export const cleanPhone = (value) => String(value || '').replace(/\D/g, '');

// Checks the form before it reaches the server, with the same rules the server uses.
export function bkashFormError({ sender, reference }) {
  if (!PHONE_PATTERN.test(cleanPhone(sender)))
    return 'Enter the 11-digit bKash number you paid from.';
  if (!TRX_PATTERN.test(cleanReference(reference)))
    return 'Enter the transaction ID (TrxID) from your bKash message.';
  return null;
}

// Creates (or reuses, for the same request) the pending taka order, then submits the TrxID.
export function useBkashOrder({ open, request, onSubmitted }) {
  const [order, setOrder] = useState(null);
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setState('loading');
    setError(null);
    try {
      const result = await institutionRequest('bkash_order', request);
      setOrder(result);
      setState(result.submitted ? 'sent' : 'ready');
    } catch (e) {
      setError(e.message);
      setState('error');
    }
    // The request object is rebuilt every render; its request_id is what identifies it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.request_id]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const submit = async (form) => {
    const problem = bkashFormError(form);
    if (problem) {
      setError(problem);
      return;
    }
    setState('sending');
    setError(null);
    try {
      await institutionRequest('bkash_submit', {
        order_id: order.order_id,
        sender: cleanPhone(form.sender),
        reference: cleanReference(form.reference),
      });
      setState('sent');
      onSubmitted?.();
    } catch (e) {
      setError(e.message);
      setState('ready');
    }
  };

  return { order, state, error, retry: load, submit };
}
