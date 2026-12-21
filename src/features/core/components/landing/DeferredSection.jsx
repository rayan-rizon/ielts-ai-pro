import React, { Component, Suspense, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { isChunkLoadError } from '@/lib/chunkLoadRecovery';
import { cn } from '@/lib/cn';

/**
 * How far ahead of the viewport a section starts rendering. About one and a
 * half phone screens: enough that a section is in place before it scrolls in,
 * without mounting the whole page at once and stalling the main thread.
 */
const RENDER_AHEAD = '1200px 0px';

/**
 * Quiet stand-in shaped like a section: a heading block and a row of cards.
 * Its drawing is absolutely positioned, so the box is exactly the reserved
 * height (`className`) and never taller: a skeleton that grew the page and then
 * shrank when the real section arrived would cause the very jump it prevents.
 */
export function SectionSkeleton({ className }) {
  return (
    <div role="status" className={cn('relative w-full overflow-hidden', className)}>
      <span className="sr-only">Loading section</span>
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 mx-auto w-full max-w-7xl px-4 py-20 motion-safe:animate-pulse sm:px-6 md:py-28"
      >
        <div className="mx-auto h-10 w-2/3 max-w-xl rounded-lg bg-[#e9e7f5] dark:bg-white/[0.06]" />
        <div className="mx-auto mt-4 h-4 w-1/2 max-w-md rounded bg-[#efeef8] dark:bg-white/[0.04]" />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="h-64 rounded-2xl border border-[#e4e2f0] bg-linear-to-b/srgb from-white to-[#faf9ff] dark:border-white/[0.07] dark:from-[#141319] dark:to-[#100f15]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function reloadAtSection(id) {
  if (id) window.history.replaceState(null, '', `#${id}`);
  window.location.reload();
}

/**
 * Keeps a section that cannot load from taking the whole page down with it.
 *
 * The usual cause is a tab opened before a deployment: the section's old code
 * file no longer exists. Rather than reload the page under the visitor and drop
 * them back at the top, this offers a reload that returns to the same section.
 */
class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (!isChunkLoadError(error)) throw error;

    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center">
        <p className="text-[15px] font-semibold text-[#07142f] dark:text-white">
          This part of the page has been updated.
        </p>
        <p className="mt-1.5 text-sm text-[#59657a] dark:text-slate-300">
          Reload to see the latest version. You will come back to this spot.
        </p>
        <button
          type="button"
          onClick={() => reloadAtSection(this.props.sectionId)}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#5a63df] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4b53c9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Reload page
        </button>
      </div>
    );
  }
}

function useSectionVisibility(eager) {
  const sectionRef = useRef(null);
  const [shouldRender, setShouldRender] = useState(
    () => eager || (typeof window !== 'undefined' && !('IntersectionObserver' in window))
  );

  useEffect(() => {
    if (eager) {
      setShouldRender(true);
      return undefined;
    }
    const section = sectionRef.current;
    if (!section || shouldRender) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShouldRender(true);
        observer.disconnect();
      },
      { rootMargin: RENDER_AHEAD }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, [eager, shouldRender]);

  return { sectionRef, shouldRender };
}

/**
 * Renders a below-the-fold section shortly before it scrolls into view.
 *
 * `reserve` is a set of responsive min-height classes matching the section's
 * real height at each breakpoint, so the page keeps its length while the
 * section is waiting and the content below does not jump when it arrives.
 */
export default function DeferredSection({
  id,
  className = '',
  reserve = '',
  wrap,
  eager = false,
  children,
}) {
  const { sectionRef, shouldRender } = useSectionVisibility(eager);
  const Wrap = wrap ?? React.Fragment;

  return (
    <div
      ref={sectionRef}
      id={id || undefined}
      className={cn('w-full', className, !shouldRender && reserve)}
      aria-busy={!shouldRender}
    >
      {shouldRender ? (
        <SectionErrorBoundary sectionId={id}>
          <Suspense fallback={<SectionSkeleton className={reserve} />}>
            <Wrap>{children}</Wrap>
          </Suspense>
        </SectionErrorBoundary>
      ) : null}
    </div>
  );
}
