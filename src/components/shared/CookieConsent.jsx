import React, { useEffect, useState } from 'react';
import { Cookie } from 'lucide-react';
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
    desc: 'Keeps login and security active',
    locked: true,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    desc: 'Measures usage to improve scoring',
    locked: false,
  },
  {
    id: 'marketing',
    label: 'Personalization',
    desc: 'Shows tips for your target band',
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
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-200 w-[calc(100vw-1.5rem)] max-w-[660px] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-3 duration-200 motion-reduce:animate-none sm:bottom-4 sm:w-[calc(100vw-2rem)]"
    >
      {showDetails && (
        <div className="mb-2 rounded-[24px] border border-[#e0e3f2] bg-white px-4 pb-3.5 pt-1 dark:border-white/[0.09] dark:bg-[#141418]">
          {PREF_ITEMS.map(({ id, label, desc, locked }, idx) =>
            locked ? (
              <div
                key={id}
                className={cn(
                  'flex min-h-[52px] items-center justify-between gap-3 py-2.5',
                  idx > 0 && 'border-t border-[#efedf6] dark:border-white/[0.07]'
                )}
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold leading-tight text-slate-900 dark:text-white">
                    {label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {desc}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#f0f1fd] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5a63df] dark:bg-[#5a63df]/20 dark:text-[#c7ccff]">
                  Always on
                </span>
              </div>
            ) : (
              <button
                key={id}
                type="button"
                role="switch"
                aria-checked={preferences[id]}
                onClick={() => setPreferences((p) => ({ ...p, [id]: !p[id] }))}
                className={cn(
                  'flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#5a63df]',
                  idx > 0 && 'border-t border-[#efedf6] dark:border-white/[0.07]'
                )}
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold leading-tight text-slate-900 dark:text-white">
                    {label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {desc}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors duration-150',
                    preferences[id] ? 'bg-[#5a63df]' : 'bg-[#d7dce8] dark:bg-white/15'
                  )}
                >
                  <span
                    className={cn(
                      'absolute left-[3px] top-[3px] h-4 w-4 rounded-full bg-white transition-transform duration-150',
                      preferences[id] ? 'translate-x-4' : 'translate-x-0'
                    )}
                  />
                </span>
              </button>
            )
          )}
          <div className="mt-2 border-t border-[#efedf6] pt-3 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => saveConsent({ functional: true, analytics: false, marketing: false })}
              className="min-h-[40px] w-full cursor-pointer rounded-full border border-[#e0e3f2] bg-white px-4 text-xs font-bold text-slate-900 touch-manipulation transition-[transform,border-color] duration-150 hover:border-slate-300 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/15 dark:bg-transparent dark:text-slate-100 dark:hover:border-white/25"
            >
              Reject all
            </button>
          </div>
        </div>
      )}

      {/* Mobile: rounded-[26px] Capsule card; Desktop: single rounded-full pill bar */}
      <div className="flex flex-col gap-2.5 rounded-[26px] border border-[#e0e3f2] bg-gradient-to-b from-white to-[#faf9ff] p-3 dark:border-white/[0.09] dark:from-[#17161d] dark:to-[#121216] sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:py-2 sm:pl-3 sm:pr-2">
        <div className="flex min-w-0 items-center gap-2.5 sm:flex-1">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f0f1fd] text-[#5a63df] dark:bg-[#5a63df]/20 dark:text-[#a9b1ff]">
            <Cookie className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="text-[12px] font-medium leading-snug text-slate-600 dark:text-slate-300">
            Cookies keep login working and improve mock scoring.
          </p>
        </div>

        <div className="grid shrink-0 grid-cols-2 items-center gap-2 sm:flex sm:justify-end sm:gap-1.5">
          <button
            type="button"
            aria-expanded={showDetails}
            onClick={() => setShowDetails((v) => !v)}
            className="min-h-[42px] cursor-pointer rounded-full border border-[#e0e3f2] bg-white px-4 text-xs font-bold text-slate-900 touch-manipulation transition-[transform,border-color] duration-150 hover:border-slate-300 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/15 dark:bg-transparent dark:text-slate-100 dark:hover:border-white/25 sm:min-h-[38px]"
          >
            {showDetails ? 'Hide' : 'Manage'}
          </button>
          <button
            type="button"
            onClick={() =>
              saveConsent(
                showDetails ? preferences : { functional: true, analytics: true, marketing: true }
              )
            }
            className="min-h-[42px] cursor-pointer rounded-full bg-[#5a63df] px-4 text-xs font-bold text-white touch-manipulation transition-[transform,background-color] duration-150 hover:bg-[#464fc0] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#13141f] sm:min-h-[38px]"
          >
            {showDetails ? 'Save choices' : 'Accept all'}
          </button>
        </div>
      </div>
    </div>
  );
}
