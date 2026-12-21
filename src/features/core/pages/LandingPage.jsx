import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import CookieConsent from '@/components/shared/CookieConsent';
import DocumentHead from '@/components/shared/DocumentHead';
import { useTheme } from '@/components/theme-provider';
import { useAuth } from '@/features/auth/context/AuthContext.jsx';
import { createPageUrl } from '@/utils';

// Eagerly loaded components (Top of the page)
import Navbar from '@/features/core/components/landing/Navbar';
import HeroSection from '@/features/core/components/landing/HeroSection';
import {
  sectionIdFromHref,
  smoothScrollToSection,
} from '@/features/core/components/landing/sectionScroll';

import DeferredSection from '@/features/core/components/landing/DeferredSection';
import {
  lazySection,
  ownChunkErrors,
  prefetchWhenIdle,
} from '@/features/core/components/landing/lazySection';

// Below-the-fold sections: split out of the first load, fetched while the
// browser is idle, and rendered shortly before they scroll into view.
const MotionProvider = lazySection(() => import('@/components/shared/MotionProvider'));
const FeaturesSection = lazySection(
  () => import('@/features/core/components/landing/FeaturesSection')
);
const HowItWorksSection = lazySection(
  () => import('@/features/core/components/landing/HowItWorksSection')
);
const ComparisonSection = lazySection(
  () => import('@/features/core/components/landing/ComparisonSection')
);
const ResultsMarqueeSection = lazySection(
  () => import('@/features/core/components/landing/ResultsMarqueeSection')
);
// Fetching this module also starts the live pricing request (see
// preloadLandingPricing), so prices are ready when the cards first render.
const PricingSection = lazySection(() =>
  import('@/features/core/components/landing/PricingSection').then((module) => {
    module.preloadLandingPricing().catch(() => {});
    return module;
  })
);
const FAQSection = lazySection(() => import('@/features/core/components/landing/FAQSection'));
const CTABanner = lazySection(() => import('@/features/core/components/landing/CTABanner'));
const Footer = lazySection(() => import('@/features/core/components/landing/Footer'));

// Page order, so the first section down the page is requested first.
const DEFERRED_MODULES = [
  MotionProvider,
  FeaturesSection,
  HowItWorksSection,
  ComparisonSection,
  ResultsMarqueeSection,
  PricingSection,
  FAQSection,
  CTABanner,
  Footer,
];
// The file names those modules build to, for ownChunkErrors.
const DEFERRED_MODULE_FILES = [
  'MotionProvider',
  'FeaturesSection',
  'HowItWorksSection',
  'ComparisonSection',
  'ResultsMarqueeSection',
  'PricingSection',
  'FAQSection',
  'CTABanner',
  'Footer',
];
const viewport = { once: true, amount: 0.12 };

/**
 * Space held for each section until it renders: a little under its measured
 * height on a phone (360–390px), a tablet (768px) and a desktop (1024–1440px).
 * Keeping the page close to its real length stops the content below from
 * jumping as sections arrive. Erring short matters: a section that grows above
 * the viewport is absorbed by the browser's scroll anchoring, while one that
 * shrinks shortens the page and shifts a visitor who is at the bottom.
 * Re-measure when a section's layout changes substantially.
 */
const RESERVE = {
  features: 'min-h-[2370px] md:min-h-[1640px] lg:min-h-[1195px]',
  howItWorks: 'min-h-[1620px] md:min-h-[1700px] lg:min-h-[715px]',
  comparison: 'min-h-[1015px] md:min-h-[1010px] lg:min-h-[855px]',
  results: 'min-h-[860px] md:min-h-[860px] lg:min-h-[820px]',
  pricing: 'min-h-[2090px] md:min-h-[2110px] lg:min-h-[1015px]',
  faq: 'min-h-[1750px] md:min-h-[1520px] lg:min-h-[985px]',
  cta: 'min-h-[715px] md:min-h-[605px] lg:min-h-[385px]',
  footer: 'min-h-[1150px] md:min-h-[660px] lg:min-h-[465px]',
};

const faqs = [
  {
    q: 'What can I practice for free?',
    a: 'The Free plan includes a limited number of Cambridge IELTS Reading and Listening tests, 5 Practice Lab sets per day, a monthly allowance of AI Writing and Speaking evaluations, vocabulary tools, and basic progress analytics. Paid plans give unlimited Reading and Listening tests.',
  },
  {
    q: 'How many Practice Lab sets can I do?',
    a: 'Free accounts can start 5 Practice Lab sets per day. The daily allowance resets at 00:00 UTC. Pro and Premium include unlimited Practice Lab sets. All learners can return to saved sets at any time.',
  },
  {
    q: 'How does the IELTS Writing feedback work?',
    a: 'After a practice task, IELTS Ai Pro returns an estimated practice band with feedback across Task Achievement or Task Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy. The report also highlights specific corrections and next steps.',
  },
  {
    q: 'What does the Speaking report assess?',
    a: 'Speaking reports organize practice feedback around Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, and Pronunciation. When acoustic pronunciation evidence is unavailable, the product identifies transcript-based estimates instead of presenting them as measured pronunciation scores.',
  },
  {
    q: 'Are AI band scores official IELTS results?',
    a: 'No. AI band scores are practice estimates designed to help you find patterns and choose what to improve next. Official IELTS results are issued only by authorized IELTS test providers and trained examiners.',
  },
  {
    q: 'How is my study plan personalized?',
    a: 'For eligible plans, your study plan uses completed practice, skill performance, target band, and study schedule to recommend focused activities. You can review progress in the analytics dashboard and continue directly into the suggested module.',
  },
  {
    q: 'Does IELTS Ai Pro cover all four IELTS skills?',
    a: 'Yes. The app includes Reading, Listening, Writing, and Speaking practice, plus Cambridge test sets, vocabulary review, study resources, progress analytics, and an adaptive study plan for eligible plans.',
  },
];

const PrimaryGlow = () => {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      data-oid="psa390_"
    >
      <div
        className="animate-landing-orb absolute -left-24 top-[-140px] h-[420px] w-[420px] rounded-full bg-primary/10 blur-[80px] transform-gpu"
        data-oid="nfg8_-1"
      />

      <div
        className="animate-landing-orb absolute right-[-180px] top-[140px] h-[520px] w-[520px] rounded-full bg-indigo-500/10 blur-[90px] transform-gpu [--landing-orb-delay:-9s]"
        data-oid="anvd_8w"
      />

      <div
        className="animate-landing-orb absolute left-[30%] bottom-[-240px] h-[520px] w-[520px] rounded-full bg-blue-500/5 blur-[100px] transform-gpu [--landing-orb-delay:-15s]"
        data-oid="a92tn3j"
      />
    </div>
  );
};

const getStructuredData = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://www.ieltsai.pro/#organization',
      name: 'IELTS Ai Pro',
      url: 'https://www.ieltsai.pro/',
      sameAs: [
        'https://www.facebook.com/ieltsaipro',
        'https://www.instagram.com/ieltsaipro/',
        'https://x.com/IELTSAiPro',
      ],
      logo: 'https://www.ieltsai.pro/apple-touch-icon.png',
    },
    // The questions below are the ones FAQSection renders on this page, so the
    // markup stays consistent with the visible content Google requires.
    {
      '@type': 'FAQPage',
      '@id': 'https://www.ieltsai.pro/#faq',
      mainEntity: faqs.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
    {
      '@type': 'WebSite',
      '@id': 'https://www.ieltsai.pro/#website',
      url: 'https://www.ieltsai.pro/',
      name: 'IELTS Ai Pro',
      publisher: { '@id': 'https://www.ieltsai.pro/#organization' },
      inLanguage: 'en',
    },
    // Deliberately a WebPage rather than a SoftwareApplication. Google's Software App
    // markup requires an aggregateRating, and the only way to satisfy that would be to
    // publish review data the product has not collected. Every page still emitting a
    // SoftwareApplication node was reported as a structured-data error, so the node is
    // dropped; reinstate it only alongside genuine reviews. This mirrors the static
    // graph in index.html, which is what non-rendering crawlers read.
    {
      '@type': 'WebPage',
      '@id': 'https://www.ieltsai.pro/#webpage',
      url: 'https://www.ieltsai.pro/',
      name: 'Free AI IELTS Practice & Mock Tests',
      description:
        'Web-based IELTS practice platform with Reading and Listening tests, AI-assisted Writing and Speaking feedback, progress analytics, vocabulary review, and adaptive study planning.',
      inLanguage: 'en',
      datePublished: '2025-10-15',
      dateModified: '2026-07-26',
      isPartOf: { '@id': 'https://www.ieltsai.pro/#website' },
      about: { '@id': 'https://www.ieltsai.pro/#organization' },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: 'https://www.ieltsai.pro/og.webp',
        width: 1731,
        height: 909,
      },
    },
  ],
});

/** The section id in a URL hash, or null when there is none or it is malformed. */
function sectionIdFromHash(hash) {
  try {
    return decodeURIComponent(hash.slice(1)) || null;
  } catch {
    return null;
  }
}

export default function LandingPage({ workspace, footer, heroFilm, noIndex = false }) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { user, loading: authLoading, authCheckComplete } = useAuth();

  const isSignedIn = Boolean(user && !authLoading);

  useEffect(() => {
    if (authCheckComplete && isSignedIn) {
      const targetPage = user?.onboarding_completed ? 'Dashboard' : 'Onboarding';
      navigate(createPageUrl(targetPage));
    }
  }, [authCheckComplete, isSignedIn, user?.onboarding_completed, navigate]);

  // Every in-page anchor on this page (navbar, mobile menu, footer) goes through
  // the corrected scroll rather than the browser's one-shot jump, which lands
  // short whenever a lazy section grows past its placeholder mid-animation.
  useEffect(() => {
    const handleAnchorClick = (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = event.target?.closest?.('a[href]');
      if (!anchor || anchor.target === '_blank') return;

      const id = sectionIdFromHref(anchor.getAttribute('href'));
      if (!id) return;

      if (smoothScrollToSection(id)) {
        event.preventDefault();
        window.history.replaceState(null, '', `#${id}`);
      }
    };

    document.addEventListener('click', handleAnchorClick);
    return () => document.removeEventListener('click', handleAnchorClick);
  }, []);

  // Arriving with a hash already in the URL (e.g. /#pricing from another page).
  useEffect(() => {
    const target = sectionIdFromHash(window.location.hash);
    if (!target) return undefined;
    const frame = requestAnimationFrame(() => {
      const example = document.getElementById(target);
      if (example?.closest('.workspace-v2')) {
        example.scrollIntoView({ behavior: 'instant', block: 'start' });
      } else {
        smoothScrollToSection(target);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // The workspace already mounts its own sections and footer. Do not fetch
  // the original homepage illustrations and components in the background.
  const isWorkspace = Boolean(workspace);
  useEffect(() => {
    if (!isWorkspace) return prefetchWhenIdle(DEFERRED_MODULES);
  }, [isWorkspace]);
  // Each section shows its own reload card when its code is gone after a
  // deployment, so the global handler must not reload the page under it.
  useEffect(() => ownChunkErrors(DEFERRED_MODULE_FILES), []);

  const handlePrimaryCta = () => {
    navigate(createPageUrl(isSignedIn ? 'Dashboard' : 'SignUp'));
  };

  const handlePricingCta = (tier) => {
    if (isSignedIn) {
      if (tier === 'free') {
        navigate(createPageUrl('Dashboard'));
      } else {
        navigate(createPageUrl('Pricing'));
      }
      return;
    }
    navigate(createPageUrl('SignUp'));
  };

  const handlePricing = () => {
    // /pricing is auth-gated; anonymous visitors compare plans on the landing page itself
    if (isSignedIn) {
      navigate(createPageUrl('Pricing'));
      return;
    }
    smoothScrollToSection('pricing');
  };

  const pageBody = (
    <>
      <main data-oid="ac5n:fg">
        <HeroSection
          heroFilm={heroFilm}
          showLearnerProof={!workspace}
          handlePricing={handlePricing}
          handlePrimaryCta={handlePrimaryCta}
          isSignedIn={isSignedIn}
          data-oid="fmlzvda"
        />

        <LandingSections
          workspace={workspace}
          handlePricing={handlePricing}
          handlePricingCta={handlePricingCta}
          handlePrimaryCta={handlePrimaryCta}
        />
      </main>

      {footer ?? (
        <DeferredSection reserve={RESERVE.footer} eager={Boolean(workspace)}>
          <Footer />
        </DeferredSection>
      )}
    </>
  );

  return (
    <>
      <DocumentHead
        title="Free AI IELTS Practice & Mock Tests | IELTS Ai Pro"
        description="Get instant AI band scores for IELTS Writing & Speaking, plus free Cambridge-style Reading and Listening mock tests. Track progress and start free today."
        canonicalUrl="https://www.ieltsai.pro/"
        keywords="AI IELTS preparation, IELTS writing checker, IELTS speaking practice, IELTS practice test, IELTS mock test online, IELTS band score calculator, free IELTS practice tests"
        structuredData={getStructuredData()}
        noIndex={noIndex}
        data-oid="r0p_zrs"
      />

      <div
        className={
          workspace
            ? 'min-h-screen overflow-x-clip font-sans antialiased text-foreground bg-background'
            : 'min-h-screen overflow-x-hidden font-sans antialiased text-foreground bg-background'
        }
        data-oid="u8d7_ia"
      >
        <div className="relative" data-oid="gta.rl:">
          {!workspace && <PrimaryGlow data-oid="gcc789r" />}

          <Navbar
            isDark={theme === 'dark'}
            setTheme={setTheme}
            handlePricing={handlePricing}
            handlePrimaryCta={handlePrimaryCta}
            isSignedIn={isSignedIn}
            showScrollProgress={!workspace}
            data-oid=":.wx3iw"
          />

          {workspace ? (
            <div id="v2-smooth-wrapper">
              <div id="v2-smooth-content">{pageBody}</div>
            </div>
          ) : (
            pageBody
          )}
        </div>
        <CookieConsent data-oid="cp1ushb" />
      </div>
    </>
  );
}

function LandingSections({ workspace, handlePricing, handlePricingCta, handlePrimaryCta }) {
  const navigate = useNavigate();
  // Resolve all intervening sections for incoming deep links. Ordinary visits
  // can defer the pricing, comparison and FAQ code until the visitor approaches.
  const eager = Boolean(workspace && window.location.hash);
  // In the preview only the persistent deferred wrappers own scroll anchors.
  const innerId = workspace ? null : undefined;
  return (
    <>
      {workspace ?? (
        <>
          <DeferredSection
            id="features"
            className="scroll-mt-28"
            reserve={RESERVE.features}
            wrap={MotionProvider}
          >
            <FeaturesSection viewport={viewport} />
          </DeferredSection>

          <DeferredSection
            id="how-it-works"
            className="scroll-mt-28"
            reserve={RESERVE.howItWorks}
            wrap={MotionProvider}
          >
            <HowItWorksSection viewport={viewport} />
          </DeferredSection>
        </>
      )}
      <DeferredSection
        id="comparison"
        className="scroll-mt-28"
        reserve={RESERVE.comparison}
        wrap={MotionProvider}
        eager={eager}
      >
        <ComparisonSection
          sectionId={innerId}
          viewport={viewport}
          handlePrimaryCta={handlePrimaryCta}
        />
      </DeferredSection>
      <DeferredSection
        id="results"
        className="scroll-mt-28"
        reserve={RESERVE.results}
        wrap={MotionProvider}
        eager={eager}
      >
        <ResultsMarqueeSection sectionId={innerId} />
      </DeferredSection>
      <DeferredSection
        id="pricing"
        className="scroll-mt-28"
        reserve={RESERVE.pricing}
        wrap={MotionProvider}
        eager={eager}
      >
        <PricingSection
          sectionId={innerId}
          handlePrimaryCta={handlePricingCta}
          viewport={viewport}
        />
      </DeferredSection>
      <DeferredSection
        id="faq"
        className="scroll-mt-28"
        reserve={RESERVE.faq}
        wrap={MotionProvider}
        eager={eager}
      >
        <FAQSection
          sectionId={innerId}
          handlePrimaryCta={workspace ? () => navigate('/contact') : undefined}
          faqs={faqs}
          viewport={viewport}
        />
      </DeferredSection>
      <DeferredSection id="cta" reserve={RESERVE.cta} wrap={MotionProvider} eager={eager}>
        <CTABanner
          floatAction={!workspace}
          handlePricing={handlePricing}
          handlePrimaryCta={handlePrimaryCta}
          viewport={viewport}
        />
      </DeferredSection>
    </>
  );
}
