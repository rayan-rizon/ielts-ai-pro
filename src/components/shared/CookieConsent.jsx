import React, { useEffect, useState } from 'react';
import { BarChart3, Cookie, Megaphone, Shield } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  refreshTrackingBootstrap,
  trackPageView,
} from '@/lib/tracking';

const PREF_ITEMS = [
  {
    id: 'functional',
    label: 'Essential',
    desc: 'Login & security',
    Icon: Shield,
    locked: true,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    desc: 'Improve score tools',
    Icon: BarChart3,
    locked: false,
  },
  {
    id: 'marketing',
    label: 'Personalization',
    desc: 'Relevant prep tips',
    Icon: Megaphone,
    locked: false,
  },
];

export default function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [preferences, setPreferences] = useState({
    functional: true,
    analytics: true,
    marketing: false,
  });

  useEffect(() => {
    try {
      const storedConsent = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!storedConsent) {
        const timer = setTimeout(() => setIsVisible(true), 1500);
        return () => clearTimeout(timer);
      }
    } catch (e) {
      console.warn('LocalStorage access denied:', e);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isVisible) {
      root.dataset.cookieDock = 'open';
    } else {
      delete root.dataset.cookieDock;
    }
    return () => {
      delete root.dataset.cookieDock;
    };
  }, [isVisible]);

  const syncConsentToDatabase = async (consentData) => {
    try {
      const { supabase } = await import('@/lib/supabase');
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase.rpc('update_user_consent', {
          p_consent_analytics: consentData.analytics,
          p_consent_marketing: consentData.marketing,
          p_consent_functional: consentData.functional,
          p_user_agent: navigator.userAgent,
        });
      }
    } catch (error) {
      console.warn('Background consent sync failed:', error);
    }
  };

  const saveConsent = (consentData) => {
    setIsVisible(false);

    try {
      const payload = {
        ...consentData,
        version: CONSENT_VERSION,
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));

      window.dispatchEvent(new Event('storage'));
      refreshTrackingBootstrap();
      trackPageView(window.location.pathname);
    } catch (error) {
      console.error('Failed to save consent locally:', error);
    }

    syncConsentToDatabase(consentData);
  };

  if (!isVisible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-1/2 z-200 w-[calc(100vw-2rem)] max-w-[660px] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-3 duration-200 motion-reduce:animate-none"
    >
      {showDetails && (
        <div className="mb-2.5 rounded-2xl border border-[#e0e3f2] bg-white p-4 dark:border-white/[0.09] dark:bg-[#141418]">
          <div className="space-y-2">
            {PREF_ITEMS.map(({ id, label, desc, Icon, locked }) => (
              <div
                key={id}
                className="flex items-center justify-between gap-4 rounded-xl border border-[#efedf6] bg-[#fbfbfe] px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className="h-4 w-4 shrink-0 text-[#5a63df] dark:text-[#a9b1ff]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{label}</p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {desc}
                    </p>
                  </div>
                </div>
                {locked ? (
                  <span className="shrink-0 rounded-full bg-[#5a63df]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5a63df] dark:bg-[#8f96ff]/20 dark:text-[#c7ccff]">
                    Always on
                  </span>
                ) : (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences[id]}
                    aria-label={label}
                    onClick={() => setPreferences((p) => ({ ...p, [id]: !p[id] }))}
                    className={cn(
                      'relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#13141f] cursor-pointer',
                      preferences[id] ? 'bg-[#5a63df]' : 'bg-slate-200 dark:bg-white/15'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform duration-150',
                        preferences[id] ? 'translate-x-4' : 'translate-x-0'
                      )}
                    />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col items-stretch justify-between gap-2.5 rounded-2xl border border-[#e0e3f2] bg-white p-3 dark:border-white/[0.09] dark:bg-[#141418] sm:flex-row sm:items-center sm:rounded-full sm:py-2 sm:pl-3 sm:pr-2">
        <div className="flex items-center gap-2.5 pr-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f3fc] text-[#5a63df] dark:bg-[#5a63df]/20 dark:text-[#a9b1ff]">
            <Cookie className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="text-xs font-medium leading-snug text-slate-700 dark:text-slate-200">
            We use cookies to power and improve your prep.
          </p>
        </div>

        {/* Phones: one full-width row, Reject and Accept equal width. */}
        <div className="flex shrink-0 items-center gap-1.5 sm:justify-end">
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="min-h-[44px] rounded-full px-3.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white sm:min-h-[38px] cursor-pointer"
          >
            {showDetails ? 'Done' : 'Manage'}
          </button>
          <button
            type="button"
            onClick={() => saveConsent({ functional: true, analytics: false, marketing: false })}
            className="min-h-[44px] flex-1 rounded-full border border-[#e0e3f2] px-3.5 sm:flex-none text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/15 dark:text-slate-200 dark:hover:border-white/25 sm:min-h-[38px] cursor-pointer"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() =>
              saveConsent(
                showDetails ? preferences : { functional: true, analytics: true, marketing: true }
              )
            }
            className="min-h-[44px] flex-1 rounded-full bg-[#5a63df] px-4 sm:flex-none text-xs font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#464fc0] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#13141f] sm:min-h-[38px] cursor-pointer"
          >
            {showDetails ? 'Save' : 'Accept'}
          </button>
        </div>
      </div>
    </div>
  );
}
