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

let pagesWithOwnTags = 0;
let fallbackTitle: HTMLTitleElement | undefined;

/**
 * Hand <head> over to a page that renders its own tags. Returns the cleanup for
 * when it unmounts: React 19 takes the page's title with it, so a page without
 * one (Settings, the test lists) needs the site name or its tab would be blank.
 */
export function takeOverHead() {
  pagesWithOwnTags += 1;
  staticHeadTags.splice(0).forEach((element) => element.remove());
  fallbackTitle?.remove();

  return () => {
    pagesWithOwnTags -= 1;
    if (pagesWithOwnTags > 0) return;
    fallbackTitle ??= document.createElement('title');
    fallbackTitle.textContent = 'IELTS Ai Pro';
    document.head.append(fallbackTitle);
  };
}
