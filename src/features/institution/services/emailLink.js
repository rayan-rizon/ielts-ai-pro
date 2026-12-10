import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { saveRequestedDestination } from '@/features/auth/utils/authDestination';

const RESEND_SECONDS = 60;
export const VALID_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return [left, () => setLeft(RESEND_SECONDS)];
}

export async function sendLink(email, destination) {
  saveRequestedDestination(destination, { crossTab: true });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${window.location.origin}/institution/login`,
    },
  });
  return !error;
}
