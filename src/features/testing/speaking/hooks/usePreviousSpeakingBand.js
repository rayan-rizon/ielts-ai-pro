import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function usePreviousSpeakingBand(userId, sessionId, markedAt) {
  const [result, setResult] = useState(null);
  const key = JSON.stringify([userId, sessionId, markedAt]);

  useEffect(() => {
    if (!userId || !sessionId || !markedAt) return undefined;
    let current = true;
    const load = async () => {
      const { data, error } = await supabase
        .from('test_sessions')
        .select('band_score')
        .eq('user_id', userId)
        .eq('test_type', 'speaking')
        .eq('evaluation_status', 'complete')
        .neq('id', sessionId)
        .gt('band_score', 0)
        .lt('evaluated_at', markedAt)
        .order('evaluated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (current && !error && Number(data?.band_score) > 0) {
        setResult({ key, score: Number(data.band_score) });
      }
    };
    void load().catch(() => {});
    return () => {
      current = false;
    };
  }, [userId, sessionId, markedAt, key]);

  return result?.key === key ? result.score : null;
}
