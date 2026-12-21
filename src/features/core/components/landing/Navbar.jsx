import React, { useState } from 'react';
import { Link } from 'react-router-dom';

import SunMedium from 'lucide-react/icons/sun-medium';
import MoonStar from 'lucide-react/icons/moon-star';
import ArrowRight from 'lucide-react/icons/arrow-right';
import Menu from 'lucide-react/icons/menu';
import X from 'lucide-react/icons/x';
import { Button } from '@/components/ui/button';
import { createPageUrl } from '@/utils';
import { cn } from '@/lib/cn';
import { Logo } from '@/components/shared/Logo';
import { useScrollProgress } from './useScrollProgress';
import DesktopNavLinks from './DesktopNavLinks';
import MobileNavMenu from './MobileNavMenu';

import Layers from 'lucide-react/icons/layers';
import PenLine from 'lucide-react/icons/pen-line';
import BookOpen from 'lucide-react/icons/book-open';
import Calculator from 'lucide-react/icons/calculator';
import GraduationCap from 'lucide-react/icons/graduation-cap';
import Tag from 'lucide-react/icons/tag';

const NAV_LINKS = [
  {
    label: 'Platform',
    href: '/#features',
    icon: Layers,
    description: 'Core IELTS AI tools & practice suite',
  },
  {
    label: 'Writing checker',
    href: '/ielts-writing-checker',
    icon: PenLine,
    description: 'Instant Band 9 criteria feedback',
  },
  {
    label: 'Blog',
    href: '/blog',
    icon: BookOpen,
    description: 'Study guides, strategies & exam tips',
  },
  {
    label: 'Calculator',
    href: '/ielts-band-score-calculator',
    icon: Calculator,
    description: 'Calculate target overall band score',
  },
  {
    label: 'Universities',
    href: '/ielts-university-requirements',
    icon: GraduationCap,
    description: 'IELTS scores universities require',
  },
  {
    label: 'Pricing',
    href: '/#pricing',
    icon: Tag,
    description: 'Flexible access & membership plans',
  },
];

/**
 * Compute Tailwind classes based on scroll state.
 *
 * Surface colours and border hairlines match the app's actual panel tokens
 * (`#e4e2f0` / `white/[0.10]`, the same pair every dashboard and analytics
 * card uses) rather than generic Tailwind slate — so the navbar reads as the
 * same product as the page underneath it, not a different one glued on top.
 */
function getNavClasses(isScrolled) {
  return {
    nav: isScrolled ? 'py-2 px-4 sm:px-6 translate-y-0' : 'py-0 px-0 translate-y-0',
    wrapper: isScrolled ? 'max-w-7xl' : 'max-w-full',
    bar: isScrolled
      ? 'h-12 md:h-14 px-4 md:px-5 rounded-full bg-white/92 dark:bg-[#141418]/92 backdrop-blur-2xl border border-[#e4e2f0] dark:border-white/[0.10] shadow-sm'
      : 'h-14 md:h-16 px-0 rounded-none bg-white/88 dark:bg-[#09090b]/92 backdrop-blur-2xl border-b border-[#e4e2f0] dark:border-white/[0.07] border-t-0 border-x-0',
    content: isScrolled ? 'max-w-full' : 'max-w-7xl mx-auto px-5 md:px-8',
  };
}

function NavActions({
  isDark,
  setTheme,
  isSignedIn,
  handlePrimaryCta,
  mobileMenuOpen,
  setMobileMenuOpen,
}) {
  return (
    <div className="flex items-center gap-2 md:gap-3 relative z-101" data-oid="z.sf-4g">
      <Button
        variant="ghost"
        className={cn(
          'relative h-11 w-11 sm:h-9 sm:w-9 rounded-full flex items-center justify-center p-0',
          'bg-[#f4f3fb] dark:bg-white/[0.06] border border-[#e4e2f0] dark:border-white/[0.10]',
          'transition-[transform,background-color,border-color] duration-quick ease-sidebar motion-reduce:transition-none hover:-translate-y-0.5 active:scale-95 cursor-pointer overflow-hidden',
          'hover:border-[#5a63df]/35 dark:hover:border-[#a3a9ff]/35'
        )}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        data-oid="6m:a:wq"
      >
        <span
          className="flex items-center justify-center transition-transform duration-200"
          data-oid="wdgwl66"
        >
          {isDark ? (
            <SunMedium className="h-4.5 w-4.5 text-amber-400" />
          ) : (
            <MoonStar className="h-4.5 w-4.5 text-[#5a63df] dark:text-[#a3a9ff]" />
          )}
        </span>
      </Button>

      <Button
        className="group hidden lg:inline-flex items-center rounded-full px-5 md:px-6 h-9 text-xs md:text-sm font-bold hover:-translate-y-0.5 active:scale-[0.98] transition-[transform,background-color] duration-quick ease-sidebar motion-reduce:transition-none bg-[#5a63df] hover:bg-[#4952ce] text-white cursor-pointer"
        onClick={handlePrimaryCta}
        data-oid="g5n7eo4"
      >
        {isSignedIn ? 'Dashboard' : 'Start Free'}
        <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
      </Button>

      {/* Mobile Menu Toggle */}
      <button
        className="group lg:hidden relative h-11 w-11 sm:h-9 sm:w-9 flex items-center justify-center p-0 rounded-full bg-[#f4f3fb] dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-[#e4e2f0] dark:border-white/[0.10] hover:bg-[#5a63df]/8 dark:hover:bg-[#a3a9ff]/[0.14] hover:text-[#5a63df] dark:hover:text-[#a3a9ff] hover:border-[#5a63df]/35 dark:hover:border-[#a3a9ff]/35 hover:-translate-y-0.5 active:scale-95 transition-[transform,background-color,border-color,color] duration-quick ease-sidebar motion-reduce:transition-none"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={mobileMenuOpen}
        aria-controls="public-navbar-menu"
        data-oid="bqhg9k2"
      >
        <span className="relative flex h-4.5 w-4.5 items-center justify-center">
          <Menu
            className={cn(
              'absolute h-4.5 w-4.5 transition-[opacity,transform] duration-quick ease-sidebar motion-reduce:transition-none',
              mobileMenuOpen ? 'rotate-90 scale-75 opacity-0' : 'rotate-0 scale-100 opacity-100'
            )}
            data-oid="vli-0_y"
          />
          <X
            className={cn(
              'absolute h-4.5 w-4.5 transition-[opacity,transform] duration-quick ease-sidebar motion-reduce:transition-none',
              mobileMenuOpen ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-75 opacity-0'
            )}
            data-oid="h3.9c:4"
          />
        </span>
      </button>
    </div>
  );
}

export default function Navbar({
  isDark,
  setTheme,
  handlePrimaryCta,
  isSignedIn,
  showScrollProgress = true,
}) {
  const { isScrolled, scrollProgress } = useScrollProgress(20, {
    trackProgress: showScrollProgress,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredLink, setHoveredLink] = useState(null);
  const cls = getNavClasses(isScrolled);

  return (
    <nav
      className={cn(
        'fixed left-0 right-0 top-0 z-100 transition-[padding,transform] duration-medium ease-sidebar motion-reduce:transition-none',
        cls.nav
      )}
      data-oid="t9q8_5n"
    >
      <div
        className={cn(
          'mx-auto w-full transition-[max-width] duration-medium ease-sidebar motion-reduce:transition-none',
          cls.wrapper
        )}
        data-oid="ol47a-."
      >
        <div
          className={cn(
            'relative flex items-center w-full transition-[height,padding,border-radius,background-color,border-color] duration-medium ease-sidebar motion-reduce:transition-none',
            cls.bar
          )}
          style={isScrolled ? { borderWidth: '1px' } : undefined}
          data-oid="xp4..v-"
        >
          {/* Scroll progress — a flat brand-tint fill, not a three-hue rainbow
              with a glow. The hairline border already gives the bar its
              elevation; the fill only needs to carry the one signal it's
              actually reporting. */}
          {showScrollProgress && isScrolled && (
            <div
              className="absolute bottom-0 left-8 right-8 h-[2px] overflow-hidden rounded-full bg-[#5a63df]/10 dark:bg-[#8f97ff]/[0.14]"
              data-oid=":fpku4w"
            >
              <div
                className="h-full w-full origin-left bg-[#5a63df] dark:bg-[#8f97ff]"
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, scrollProgress / 100))})` }}
                data-oid="yu2y4lq"
              />
            </div>
          )}

          {/* Centered Content Wrapper */}
          <div
            className={cn(
              'flex items-center justify-between w-full transition-[max-width,padding] duration-medium ease-sidebar motion-reduce:transition-none z-10',
              cls.content
            )}
          >
            <Link
              to={createPageUrl('Index')}
              className="relative z-101 shrink-0"
              data-oid="6et:210"
            >
              <Logo size="md" />
            </Link>

            {/* Desktop Navigation */}
            <DesktopNavLinks links={NAV_LINKS} hoveredLink={hoveredLink} onHover={setHoveredLink} />

            <NavActions
              isDark={isDark}
              setTheme={setTheme}
              isSignedIn={isSignedIn}
              handlePrimaryCta={handlePrimaryCta}
              mobileMenuOpen={mobileMenuOpen}
              setMobileMenuOpen={setMobileMenuOpen}
            />
          </div>

          {/* Mobile Menu */}
          <MobileNavMenu
            isOpen={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
            links={NAV_LINKS}
            isSignedIn={isSignedIn}
            handlePrimaryCta={handlePrimaryCta}
            isScrolled={isScrolled}
          />
        </div>
      </div>
    </nav>
  );
}
