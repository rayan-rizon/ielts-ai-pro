import React, { useEffect, useRef, useState } from 'react';
import { scrollToNode } from '../deskHooks';

/** A heading counts as reached once it is this close under the bar, in pixels. */
const REACHED = 40;

const headingsIn = (report) =>
  [...report.querySelectorAll('h2[id^="desk-"]')].filter((node) => !node.closest('.rd-side'));

const read = (headings) => headings.map(({ id, textContent }) => ({ id, label: textContent }));

const sameSections = (a, b) =>
  a.length === b.length && a.every(({ id, label }, i) => id === b[i].id && label === b[i].label);

/** Nothing is left below, so a short last section can never reach the bar. */
const atEnd = ({ scrollTop, clientHeight, scrollHeight }) =>
  scrollTop > 0 && scrollTop + clientHeight >= scrollHeight - 2;

/** The report's own headings, and the one being read. */
function useSections(bar) {
  const [sections, setSections] = useState([]);
  const [current, setCurrent] = useState(null);

  // Sections come and go with the task and with what was measured, so this looks after every
  // render; it changes nothing, and so stops, once the list is the same.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const found = read(headingsIn(bar.current.parentElement));
    setSections((known) => (sameSections(known, found) ? known : found));
  });

  useEffect(() => {
    let frame = 0;
    const follow = ({ target }) => {
      const page = target === document ? document.scrollingElement : target;
      // The bar and lists inside the report scroll too; only the page moves the reader on.
      if (page === bar.current || !page.contains(bar.current)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!bar.current) return;
        const line = bar.current.getBoundingClientRect().bottom + REACHED;
        const headings = headingsIn(bar.current.parentElement);
        const passed = headings.filter((node) => node.getBoundingClientRect().top < line);
        setCurrent((atEnd(page) ? headings : passed).at(-1)?.id ?? null);
      });
    };
    // The report scrolls inside the page, and such scrolls only reach a capturing listener.
    document.addEventListener('scroll', follow, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', follow, { capture: true });
    };
  }, [bar]);

  return { sections, current };
}

/** Where you are in a long report on a small screen, and a way to the other sections. */
export function SectionBar({ t }) {
  const bar = useRef(null);
  const { sections, current } = useSections(bar);

  useEffect(() => {
    const chip = bar.current.querySelector('[aria-current]');
    if (!chip) return;
    const [box, own] = [bar.current, chip].map((node) => node.getBoundingClientRect());
    bar.current.scrollBy?.({ left: own.left + own.width / 2 - (box.left + box.width / 2) });
  }, [current]);

  const goTo = (id) =>
    scrollToNode(headingsIn(bar.current.parentElement).find((node) => node.id === id));

  return (
    <nav ref={bar} className="rd-jump" aria-label={t('jumpLabel')}>
      {sections.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'location' : undefined}
          onClick={() => goTo(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
