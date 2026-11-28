import { supabase } from '@/lib/supabase';

export async function fetchWritingCreditStatus(userId) {
  const { data, error } = await supabase.rpc('writing_credit_status', { p_user_id: userId });
  if (error) throw error;
  return data?.[0] ?? null;
}

/** The library's quota display expects units of half a Writing credit. */
export async function fetchWritingQuota(userId) {
  const status = await fetchWritingCreditStatus(userId);
  if (!status) return null;
  const daily = Math.floor(Number(status.daily_remaining) * 2);
  const monthly = Number(status.monthly_remaining) * 2;
  return {
    daily_remaining: daily,
    monthly_remaining: monthly,
    monthly_used: Number(status.monthly_used) * 2,
    allowed: Math.min(daily, monthly) >= 1,
  };
}
