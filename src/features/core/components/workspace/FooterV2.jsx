import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ArrowRight from 'lucide-react/icons/arrow-right';
import ArrowUp from 'lucide-react/icons/arrow-up';
import ArrowUpRight from 'lucide-react/icons/arrow-up-right';
import Check from 'lucide-react/icons/check';
import Mail from 'lucide-react/icons/mail';
import ShieldCheck from 'lucide-react/icons/shield-check';
import { toast } from 'sonner';
import { Facebook, Instagram } from '@/components/shared/BrandIcons';
import { detectLocation } from '@/lib/pricingUtils';
import './footerV2.css';

const FOOTER_EMAIL = 'mail@ieltsai.pro';

const NAV_COLUMNS = [
  {
    title: 'Practice & Tests',
    links: [
      { label: 'Reading & Listening Tests', href: '/cambridge-ielts-practice-tests' },
      { label: 'Writing Task Evaluator', href: '/ielts-writing-checker' },
      { label: 'Speaking Test Simulator', href: '/ielts-speaking-practice-ai' },
    ],
  },
  {
    title: 'Tools & Data',
    links: [
      { label: 'Band Score Calculator', href: '/ielts-band-score-calculator' },
      { label: 'University Requirements', href: '/ielts-university-requirements' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { label: 'IELTS Prep Blog & Guides', href: '/blog' },
      { label: 'For Institutions', href: '/institutions' },
      { label: 'Pricing Plans & Access', href: '/#pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About Platform', href: '/about' },
      { label: 'Contact Support', href: '/contact' },
      { label: 'Email Support', href: `mailto:${FOOTER_EMAIL}` },
    ],
  },
];

const GLOBAL_LEGAL_LINKS = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
  { label: 'Refund & Cancellation', href: '/refund' },
];

const BANGLADESH_LEGAL_LINKS = [
  { label: 'Privacy Notice', href: '/bd/privacy' },
  { label: 'Terms & Conditions', href: '/bd/terms' },
  { label: 'Refund & Cancellation', href: '/bd/refund-cancellation' },
];

function XIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  { label: 'Facebook', href: 'https://www.facebook.com/ieltsaipro', Icon: Facebook },
  { label: 'Instagram', href: 'https://www.instagram.com/ieltsaipro/', Icon: Instagram },
  { label: 'X', href: 'https://x.com/IELTSAiPro', Icon: XIcon },
];

function FooterMonogram() {
  return (
    <svg width="28" height="26" viewBox="0 0 270 250" fill="none" aria-hidden="true">
      <defs>
        <linearGradient
          id="ft-v2-slash"
          x1="198"
          y1="154"
          x2="316"
          y2="74"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#6C4CFF" />
          <stop offset="1" stopColor="#A977FF" />
        </linearGradient>
        <linearGradient
          id="ft-v2-leg"
          x1="235"
          y1="155"
          x2="305"
          y2="253"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#A977FF" />
          <stop offset="0.55" stopColor="#7D55FF" />
          <stop offset="1" stopColor="#6C4CFF" />
        </linearGradient>
      </defs>
      <g transform="translate(-52 -16)">
        <path
          d="M211 21 L160 22 L55 252 L125 252 L207 173 L195 146 L151 173 L145 174 L185 82 L205 127 L249 103 Z"
          fill="#F5F6FF"
        />
        <path d="M265 139 L223 179 L257 253 L316 253 L311 238 Z" fill="url(#ft-v2-leg)" />
        <path d="M316 74 L198 144 L198 149 L208 172 Z" fill="url(#ft-v2-slash)" />
      </g>
    </svg>
  );
}

function isModifiedClick(event) {
  return Boolean(
    event &&
    (event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey)
  );
}

function scrollToTop() {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
}

function FooterNavLink({ href, children }) {
  const handleClick = (event) => {
    if (!isModifiedClick(event)) scrollToTop();
  };

  if (href.startsWith('mailto:') || href.startsWith('/#')) {
    return (
      <a href={href} className="footer-v2-link">
        {children}
        <ArrowRight
          size={13}
          strokeWidth={1.75}
          className="footer-v2-link-arrow"
          aria-hidden="true"
        />
      </a>
    );
  }

  return (
    <Link to={href} className="footer-v2-link" onClick={handleClick} viewTransition>
      {children}
      <ArrowRight
        size={13}
        strokeWidth={1.75}
        className="footer-v2-link-arrow"
        aria-hidden="true"
      />
    </Link>
  );
}

function useLegalLinks() {
  const location = useLocation();
  const [detectedCountry, setDetectedCountry] = useState('');
  const isRegionalRoute =
    location.pathname.startsWith('/bd/') || location.pathname.startsWith('/bn/');
  const legalLinks =
    isRegionalRoute || detectedCountry === 'BD' ? BANGLADESH_LEGAL_LINKS : GLOBAL_LEGAL_LINKS;

  useEffect(() => {
    let cancelled = false;
    detectLocation()
      .then((country) => {
        if (!cancelled) setDetectedCountry(country || '');
      })
      .catch(() => {
        if (!cancelled) setDetectedCountry('');
      });

    return () => {
      cancelled = true;
    };
  }, [location.pathname, location.search]);

  return legalLinks;
}

function useEmailCopy() {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(FOOTER_EMAIL);
      toast.success('Email address copied to clipboard!');
    } catch {
      toast.error('Could not copy email address.');
      return;
    }

    window.clearTimeout(copyTimerRef.current);
    setCopied(true);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return { copied, handleCopyEmail };
}

function FooterNavigation() {
  return (
    <nav className="footer-v2-nav" aria-label="Footer navigation">
      {NAV_COLUMNS.map((column) => (
        <div key={column.title}>
          <h2 className="footer-v2-col-head">{column.title}</h2>
          <ul className="footer-v2-list">
            {column.links.map((link) => (
              <li key={link.label}>
                <FooterNavLink href={link.href}>{link.label}</FooterNavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function FooterV2() {
  const currentYear = new Date().getFullYear();
  const legalLinks = useLegalLinks();
  const { copied, handleCopyEmail } = useEmailCopy();
  return (
    <footer className="footer-v2" aria-label="Footer">
      <div className="footer-v2-accent" aria-hidden="true" />

      <div className="footer-v2-container">
        <div className="footer-v2-top">
          <div className="footer-v2-brand">
            <Link to="/" className="footer-v2-logo" aria-label="IELTS Ai Pro home" viewTransition>
              <FooterMonogram />
              <span>
                IELTS <span className="footer-v2-logo-accent">Ai Pro</span>
              </span>
            </Link>
            <p>
              Web-based practice for Reading, Listening, Writing, and Speaking with criterion-based
              AI estimates, error review, and progress analytics.
            </p>
          </div>

          <div className="footer-v2-utils">
            <button
              type="button"
              className="footer-v2-control"
              data-copied={copied}
              onClick={handleCopyEmail}
              aria-label={`Copy email address ${FOOTER_EMAIL}`}
            >
              <span className="footer-v2-icon-swap" aria-hidden="true">
                <Mail size={15} strokeWidth={1.75} data-visible={!copied} />
                <Check size={15} strokeWidth={2} data-visible={copied} />
              </span>
              <span>{copied ? 'Copied' : FOOTER_EMAIL}</span>
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? 'Email address copied to clipboard' : ''}
            </span>

            <a
              href="https://www.producthunt.com/products/ielts-ai-pro"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-v2-control footer-v2-ph"
            >
              <span className="footer-v2-ph-mark" aria-hidden="true">
                P
              </span>
              <span>Product Hunt</span>
              <ArrowUpRight size={14} strokeWidth={1.75} color="#ff9e82" aria-hidden="true" />
            </a>

            <div className="footer-v2-socials" aria-label="Social links">
              {SOCIAL_LINKS.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-v2-social"
                  aria-label={`Follow us on ${label}`}
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>
        </div>

        <FooterNavigation />
      </div>

      <div className="footer-v2-bottom">
        <div className="footer-v2-bottom-inner">
          <div className="footer-v2-legal">
            <span className="footer-v2-year">© {currentYear} IELTS Ai Pro</span>
            {legalLinks.map((link) => (
              <React.Fragment key={link.href}>
                <span className="footer-v2-sep" aria-hidden="true" />
                <Link
                  to={link.href}
                  onClick={(event) => {
                    if (!isModifiedClick(event)) scrollToTop();
                  }}
                  viewTransition
                >
                  {link.label}
                </Link>
              </React.Fragment>
            ))}
          </div>

          <div className="footer-v2-right">
            <span className="footer-v2-disclaimer">
              <ShieldCheck size={14} strokeWidth={1.75} color="#9ca3ff" aria-hidden="true" />
              <span>Not affiliated with IELTS, IDP, or British Council.</span>
            </span>
            <button
              type="button"
              className="footer-v2-top-btn"
              onClick={scrollToTop}
              aria-label="Scroll back to top"
            >
              <ArrowUp size={13} strokeWidth={1.75} aria-hidden="true" />
              Top
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
