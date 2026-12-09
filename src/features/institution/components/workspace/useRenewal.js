import { useEffect, useRef, useState } from 'react';
import { renewableSeats, renewalPurchase } from '../../services/renewal';

// `?renew=1` (from the Renew button or the owner email) fills checkout for the ending students.
export function useRenewal({ data, params, setParams, setPurchase }) {
  const [seats, setSeats] = useState([]);
  const applied = useRef(false);
  const wanted = params.get('renew') === '1';
  useEffect(() => {
    if (!wanted) {
      applied.current = false;
      setSeats([]);
      return;
    }
    if (!data || applied.current) return;
    applied.current = true;
    const ending = renewableSeats(data.seats);
    setSeats(ending);
    if (ending.length) setPurchase(renewalPurchase(ending, data.orders));
  }, [wanted, data, setPurchase]);
  const clear = () =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete('renew');
      return next;
    });
  return { seats, ids: seats.map((s) => s.id), clear };
}
