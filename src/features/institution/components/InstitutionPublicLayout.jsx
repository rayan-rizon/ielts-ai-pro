import { Link, useLocation } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { Logo } from '@/components/shared/Logo';
import { preloadInstitutionEntryRoute } from '../services/entry';

export default function InstitutionPublicLayout({ children }) {
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#ebecf2] text-slate-900 selection:bg-[#5a63df]/20 dark:bg-[#08080a] dark:text-slate-100">
      {/* Subtle architectural dot-grid and neutral tonal depth — no colorful blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        style={{ viewTransitionName: 'institution-backdrop' }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.11)_1px,transparent_0)] bg-size-[22px_22px] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_55%_at_50%_14%,rgba(255,255,255,0.82),transparent_72%)] dark:bg-[radial-gradient(ellipse_72%_48%_at_50%_10%,rgba(90,99,223,0.10),transparent_70%)]" />
      </div>

      <header
        className="relative z-20 border-b border-slate-200/90 bg-white dark:border-white/[0.08] dark:bg-[#0e0e13]"
        style={{ viewTransitionName: 'institution-header' }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link
            to="/institution/login"
            viewTransition
            onMouseEnter={() => preloadInstitutionEntryRoute('/institution/login')}
            onFocus={() => preloadInstitutionEntryRoute('/institution/login')}
            aria-label="IELTS Ai Pro Institution Portal"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df]"
          >
            <Logo size="sm" animated={false} />
            <span className="hidden items-center rounded-full border border-[#5a63df]/25 bg-[#5a63df]/[0.07] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4951cb] sm:inline-flex dark:border-[#8f97ff]/25 dark:bg-[#8f97ff]/[0.12] dark:text-[#bfc3ff]">
              Institution Portal
            </span>
          </Link>
          <nav
            aria-label="Institution entry"
            className="flex items-center gap-2 text-xs font-semibold"
          >
            {[
              ['/institution/login', 'Sign in'],
              ['/institution/apply', 'Request access'],
            ].map(([path, label]) => (
              <Link
                key={path}
                to={path}
                viewTransition
                onMouseEnter={() => preloadInstitutionEntryRoute(path)}
                onFocus={() => preloadInstitutionEntryRoute(path)}
                aria-current={location.pathname === path ? 'page' : undefined}
                className={`inline-flex items-center justify-center rounded-lg border px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] ${location.pathname === path ? 'border-[#5a63df]/35 bg-[#5a63df]/[0.09] text-[#4951cb] dark:border-[#8f97ff]/35 dark:bg-[#8f97ff]/[0.12] dark:text-[#bfc3ff]' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-[#141319] dark:text-slate-300 dark:hover:border-white/20 dark:hover:bg-white/5'}`}
              >
                {label}
              </Link>
            ))}
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5a63df] dark:border-white/10 dark:bg-[#141319] dark:text-slate-400 dark:hover:border-white/20 dark:hover:bg-white/5 dark:hover:text-slate-100"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </nav>
        </div>
      </header>
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-10">
        {children}
      </main>
      <footer
        className="relative z-10 border-t border-slate-200/90 bg-white/80 py-4 text-xs text-slate-600 dark:border-white/[0.08] dark:bg-[#0c0c10]/85 dark:text-slate-400"
        style={{ viewTransitionName: 'institution-footer' }}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-8">
          <span>© {new Date().getFullYear()} IELTS Ai Pro</span>
          <span>Students: sign in on the IELTS Ai Pro app, not here.</span>
        </div>
      </footer>
    </div>
  );
}
