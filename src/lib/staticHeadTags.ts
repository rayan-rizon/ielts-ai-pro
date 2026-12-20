/**
 * index.html and the prerendered pages ship default SEO tags. Once a page
 * renders its own, the defaults must go, or crawlers see two of each.
 *
 * They are collected when this module loads, before React renders. React 19
 * writes page tags straight into <head> with nothing to tell them apart, so a
 * later search would also match, and delete, tags that React still owns.
 */
const STATIC_HEAD_SELECTOR = [
  'head title',
  'meta[name="description"]',
  'meta[name="keywords"]',
  'meta[name="robots"]',
  'link[rel="canonical"]',
  'meta[property^="og:"]',
  'meta[name^="twitter:"]',
  'script[data-static-seo]',
].join(',');

const staticHeadTags =
  typeof document === 'undefined' ? [] : [...document.querySelectorAll(STATIC_HEAD_SELECTOR)];

export function removeStaticHeadTags() {
  staticHeadTags.splice(0).forEach((element) => element.remove());
}
