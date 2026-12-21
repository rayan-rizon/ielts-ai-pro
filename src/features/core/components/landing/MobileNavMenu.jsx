import React from 'react';
import { createPortal } from 'react-dom';
import ChevronRight from 'lucide-react/icons/chevron-right';
import Sparkles from 'lucide-react/icons/sparkles';
import ArrowRight from 'lucide-react/icons/arrow-right';

const PRODUCT_HREFS = new Set([
  '/#features',
  '/ielts-writing-checker',
  '/ielts-band-score-calculator',
]);

const BADGE_BY_HREF = {
  '/ielts-writing-checker': 'FREE',
};

function MenuRow({ link, onClose }) {
  const Icon = link.icon || Sparkles;
  const badge = link.badge || BADGE_BY_HREF[link.href];

  return (
    <a
      href={link.href}
      onClick={onClose}
      className="group flex min-h-[42px] items-center gap-2.5 rounded-lg px-2 py-1 transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[#f4f3fb] active:scale-[0.97] dark:hover:bg-white/[0.06]"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#ebe9f5] bg-[#faf9ff] text-slate-500 transition-[background-color,border-color,color] duration-150 motion-reduce:transition-none group-hover:border-[#5a63df]/25 group-hover:bg-[#5a63df]/8 group-hover:text-[#5a63df] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#a1a1aa] dark:group-hover:border-[#a3a9ff]/30 dark:group-hover:bg-[#a3a9ff]/12 dark:group-hover:text-[#a3a9ff]">
        <Icon className="h-[15px] w-[15px]" strokeWidth={1.75} aria-hidden="true" />
      </span>

      <span className="flex-1 truncate text-[13.5px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-[#f4f4f5]">
        {link.label}
      </span>

      {badge && (
        <span className="rounded-full bg-[#5a63df]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.06em] text-[#5a63df] dark:bg-[#a3a9ff]/15 dark:text-[#a3a9ff]">
          {badge}
        </span>
      )}

      <ChevronRight
        className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-[transform,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none group-hover:translate-x-0.5 group-hover:text-[#5a63df] dark:text-white/20 dark:group-hover:text-[#a3a9ff]"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </a>
  );
}

/**
 * Compact grouped mobile navigation card, portalled to `document.body` so the
 * navbar bar's `backdrop-blur` does not hijack the `position: fixed` block.
 */
export default function MobileNavMenu({
  isOpen,
  onClose,
  links,
  isSignedIn,
  handlePrimaryCta,
  isScrolled,
}) {
  if (typeof document === 'undefined') return null;

  const menuTop = isScrolled ? 'top-16 sm:top-18' : 'top-14 sm:top-16';
  const productLinks = links.filter((link) => PRODUCT_HREFS.has(link.href));
  const exploreLinks = links.filter((link) => !PRODUCT_HREFS.has(link.href));

  return createPortal(
    isOpen ? (
      <>
        <div
          className={`fixed inset-0 ${menuTop} z-90 bg-slate-950/50 motion-safe:animate-in motion-safe:fade-in-0 duration-150 ease-out motion-reduce:animate-none dark:bg-black/65 lg:hidden`}
          onClick={onClose}
        />

        <div
          id="public-navbar-menu"
          className={`fixed left-3 right-3 ${menuTop} z-99 mt-1.5 origin-top-right max-h-[calc(100dvh-5rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border border-[#e4e2f0] bg-white shadow-[0_12px_32px_-12px_rgba(15,23,42,0.14),0_2px_6px_-1px_rgba(15,23,42,0.05)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:animate-none dark:border-white/[0.11] dark:bg-[#141418] sm:left-1/2 sm:right-auto sm:w-[min(26rem,calc(100vw-1.5rem))] sm:-translate-x-1/2 lg:hidden`}
        >
          <div className="p-1.5">
            {productLinks.length > 0 && (
              <>
                <p className="px-2 pb-0.5 pt-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-[#71717a]">
                  Product &amp; tools
                </p>
                <div>
                  {productLinks.map((link) => (
                    <MenuRow key={link.label} link={link} onClose={onClose} />
                  ))}
                </div>
              </>
            )}

            {productLinks.length > 0 && exploreLinks.length > 0 && (
              <div className="mx-1.5 my-1 h-px bg-[#efedf6] dark:bg-white/[0.07]" />
            )}

            {exploreLinks.length > 0 && (
              <>
                <p className="px-2 pb-0.5 pt-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-[#71717a]">
                  Explore
                </p>
                <div>
                  {exploreLinks.map((link) => (
                    <MenuRow key={link.label} link={link} onClose={onClose} />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="border-t border-[#e4e2f0] bg-[#faf9ff] p-2 dark:border-white/[0.08] dark:bg-[#0f0f12]">
            <button
              type="button"
              className="group flex h-10 w-full cursor-pointer items-center justify-between rounded-xl bg-[#5a63df] px-3.5 text-[13px] font-bold text-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[#4952ce] active:scale-[0.97]"
              onClick={() => {
                onClose();
                handlePrimaryCta();
              }}
            >
              <span>{isSignedIn ? 'Go to Dashboard' : 'Start Free Practice'}</span>
              <span className="flex items-center gap-1.5">
                {!isSignedIn && (
                  <span className="rounded-full bg-white/16 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-white/95">
                    Free
                  </span>
                )}
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>
        </div>
      </>
    ) : null,
    document.body
  );
}
