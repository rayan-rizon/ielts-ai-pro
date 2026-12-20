import { act, cleanup, render } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const STATIC_HEAD = `
  <title>Static title</title>
  <meta name="description" content="Static description" />
  <meta name="robots" content="index" />
  <link rel="canonical" href="https://www.ieltsai.pro/" />
  <meta property="og:title" content="Static title" />
  <script data-static-seo type="application/ld+json">{"static":true}</script>
`;

const contents = (selector, attribute) =>
  [...document.querySelectorAll(selector)].map((element) =>
    attribute ? element.getAttribute(attribute) : element.textContent
  );

async function loadDocumentHead() {
  vi.resetModules();
  const { default: DocumentHead } = await import('@/components/shared/DocumentHead');
  return DocumentHead;
}

const page = (DocumentHead, name) => (
  <HelmetProvider>
    <DocumentHead
      key={name}
      title={`${name} page | IELTS Ai Pro`}
      description={`${name} description`}
      canonicalUrl={`https://www.ieltsai.pro/${name}`}
      structuredData={{ name }}
    />
  </HelmetProvider>
);

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)));

function expectOnlyTagsFor(name) {
  expect(contents('head title')).toEqual([`${name} page | IELTS Ai Pro`]);
  expect(contents('meta[name="description"]', 'content')).toEqual([`${name} description`]);
  expect(contents('meta[name="robots"]', 'content')).toHaveLength(1);
  expect(contents('link[rel="canonical"]', 'href')).toEqual([`https://www.ieltsai.pro/${name}`]);
  expect(contents('meta[property="og:title"]', 'content')).toEqual([
    `${name} page | IELTS Ai Pro`,
  ]);
  expect(contents('script[type="application/ld+json"]')).toEqual([JSON.stringify({ name })]);
}

describe('DocumentHead', () => {
  beforeEach(() => {
    document.head.innerHTML = STATIC_HEAD;
  });
  afterEach(() => {
    cleanup();
    document.head.innerHTML = '';
  });

  it('replaces the static tags from index.html with exactly one set of page tags', async () => {
    const DocumentHead = await loadDocumentHead();
    render(page(DocumentHead, 'about'));
    await settle();
    expectOnlyTagsFor('about');
  });

  it('keeps exactly one set of tags when the visitor moves to another page', async () => {
    const DocumentHead = await loadDocumentHead();
    const { rerender, unmount } = render(page(DocumentHead, 'about'));
    await settle();
    rerender(page(DocumentHead, 'pricing'));
    await settle();
    expectOnlyTagsFor('pricing');
    expect(() => unmount()).not.toThrow();
  });

  it('names the tab after the site on a page that sets no title, then hands it back', async () => {
    const DocumentHead = await loadDocumentHead();
    const { rerender } = render(page(DocumentHead, 'about'));
    await settle();
    rerender(<p>Settings</p>);
    await settle();
    expect(contents('head title')).toEqual(['IELTS Ai Pro']);
    rerender(page(DocumentHead, 'pricing'));
    await settle();
    expectOnlyTagsFor('pricing');
  });

  it('keeps the outer page title when a nested page unmounts', async () => {
    const DocumentHead = await loadDocumentHead();
    const nested = (name) => <DocumentHead key={name} title={`${name} | IELTS Ai Pro`} />;
    const { rerender } = render(
      <>
        {nested('layout')}
        {nested('tab')}
      </>
    );
    await settle();
    expect(contents('head title')).toEqual(['tab | IELTS Ai Pro']);
    rerender(<>{nested('layout')}</>);
    await settle();
    expect(contents('head title')).toEqual(['layout | IELTS Ai Pro']);
  });

  it('leaves accessible titles inside inline icons alone', async () => {
    const DocumentHead = await loadDocumentHead();
    const { container } = render(
      <>
        <svg>
          <title>Chart icon</title>
        </svg>
        {page(DocumentHead, 'about')}
      </>
    );
    await settle();
    expect(container.querySelector('svg title')?.textContent).toBe('Chart icon');
  });
});
