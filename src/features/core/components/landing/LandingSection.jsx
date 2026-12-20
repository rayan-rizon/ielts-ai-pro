/* eslint-disable react-refresh/only-export-components */
import React from 'react';
import { m } from 'framer-motion';
import { WordByWordText, splitWords } from '@/components/ui/word-by-word-text';
import { cn } from '@/lib/cn';

export const landingReveal = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.2, 0, 0, 1] },
  },
};

export const landingStagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.08 } },
};

/**
 * Section title for the landing page. The lead phrase is set in ink and the
 * closing phrase in the brand accent, in the same face and weight: the colour
 * carries the emphasis. The handwritten face is kept for the hero alone, so it
 * stays a single signature moment rather than a pattern on every section.
 */
export function SectionHeading({ title, script, suffix, description, viewport, className }) {
  const titleWords = typeof title === 'string' ? splitWords(title) : [];
  const scriptWords = typeof script === 'string' ? splitWords(script) : [];

  return (
    <m.div
      initial="hidden"
      whileInView="show"
      viewport={viewport}
      variants={landingStagger}
      className={cn('mx-auto max-w-4xl text-center', className)}
    >
      <h2 className="text-balance text-[clamp(2.25rem,4.6vw,4rem)] font-black leading-[1.02] tracking-[-0.045em] text-[#07142f] dark:text-white">
        {typeof title === 'string' ? <WordByWordText text={title} startIndex={0} /> : title}{' '}
        {script && (
          <span className="text-[#5a63df] dark:text-[#8f96ff]">
            {typeof script === 'string' ? (
              <WordByWordText text={script} startIndex={titleWords.length} />
            ) : (
              script
            )}
          </span>
        )}{' '}
        {suffix &&
          (typeof suffix === 'string' ? (
            <WordByWordText text={suffix} startIndex={titleWords.length + scriptWords.length} />
          ) : (
            suffix
          ))}
      </h2>
      {description && (
        <m.p
          variants={landingReveal}
          className="mx-auto mt-5 max-w-2xl text-pretty text-[15px] font-medium leading-7 text-[#59657a] dark:text-slate-300 md:text-[17px]"
        >
          {description}
        </m.p>
      )}
    </m.div>
  );
}

export function GlassPanel({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'border border-white/90 bg-white/74 shadow-[0_24px_70px_-36px_rgba(31,52,106,0.4)] backdrop-blur-2xl dark:border-white/10 dark:bg-white/5.5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export const SoftSection = React.forwardRef(function SoftSection(
  { className, children, ...props },
  ref
) {
  return (
    <section
      ref={ref}
      className={cn(
        'relative overflow-hidden bg-[#fcfdff] py-20 dark:bg-[#08080a] md:py-28',
        className
      )}
      {...props}
    >
      <div className="pointer-events-none absolute -left-48 top-12 h-96 w-96 rounded-full bg-[#c9f3eb]/45 blur-[100px] dark:bg-[#5a63df]/8" />
      <div className="pointer-events-none absolute -right-40 top-1/3 h-112 w-112 rounded-full bg-[#d8ddff]/55 blur-[110px] dark:bg-[#5a63df]/10" />
      {children}
    </section>
  );
});
