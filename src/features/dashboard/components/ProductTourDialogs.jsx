import React, { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Logo } from '@/components/shared/Logo';
import { cn } from '@/lib/cn';
import { MICRO, MUTED, NUM, PANEL, Pill, WELL } from './primitives';
import { placeTourCard, tourCardWidth } from '../lib/productTourPlacement';

const PRIMARY =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5a63df] font-extrabold text-white transition-[background-color,scale] duration-150 hover:bg-[#4a52c9] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]';
const QUIET =
  'inline-flex items-center justify-center gap-1 rounded-md font-bold text-slate-600 transition-[color,scale] duration-150 hover:text-slate-900 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#5a63df] dark:text-slate-300 dark:hover:text-white';

function CloseButton({ onClick, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close tour"
      className={cn(
        'grid h-8 w-8 place-items-center rounded-md text-slate-500 transition-colors duration-150 hover:bg-slate-200/60 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#5a63df] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white',
        className
      )}
    >
      <X className="h-4 w-4" />
    </button>
  );
}

/** Centred card used to open and to close the tour. */
function TourMessage({ label, title, body, primary, secondary, onDismiss }) {
  return (
    <div className="grid h-full place-items-center overflow-y-auto bg-slate-950/66 p-3 dark:bg-black/76">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-tour-title"
        aria-describedby="product-tour-body"
        className={cn(PANEL, 'w-full max-w-[382px] overflow-hidden')}
      >
        <div
          className={cn(
            WELL,
            'relative flex h-12 items-center justify-center border-b border-[#e4e2f0] px-4 dark:border-white/[0.07]'
          )}
        >
          <Logo size="md" animated={false} />
          <CloseButton onClick={onDismiss} className="absolute right-2" />
        </div>
        <div className="p-5 text-center">
          <Pill tone="accent" className="mx-auto w-fit">
            {label}
          </Pill>
          <h2
            id="product-tour-title"
            className="mt-3 text-balance text-xl font-black tracking-tight text-slate-900 dark:text-white"
          >
            {title}
          </h2>
          <p
            id="product-tour-body"
            className={cn(
              'mx-auto mt-2 max-w-[320px] text-pretty text-[13px] font-medium leading-relaxed',
              MUTED
            )}
          >
            {body}
          </p>
          <button
            type="button"
            onClick={primary.onClick}
            autoFocus
            className={cn(PRIMARY, 'mt-5 h-11 w-full px-4 text-[13px]')}
          >
            {primary.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={secondary.onClick}
            className={cn(QUIET, 'mt-2 min-h-10 px-3 text-[12px]')}
          >
            {secondary.label}
          </button>
        </div>
      </section>
    </div>
  );
}

export function TourWelcome({ firstName, stops, onStart, onDismiss }) {
  return (
    <TourMessage
      label="Quick tour"
      title={firstName ? `Welcome, ${firstName}` : 'Welcome'}
      body={`See where to start and how to track your band. ${stops} short stops, under a minute.`}
      primary={{ label: 'Show me around', onClick: onStart }}
      secondary={{ label: 'Skip for now', onClick: onDismiss }}
      onDismiss={onDismiss}
    />
  );
}

export function TourFinish({ firstTest, onStartTest, onDismiss }) {
  const reason = firstTest.isChosen
    ? `You said ${firstTest.label} needs the most work, so start there.`
    : `${firstTest.label} is a good place to start.`;
  return (
    <TourMessage
      label="You’re ready"
      title="Now try a test"
      body={`${reason} You can replay this tour from Quick tour on your dashboard.`}
      primary={{ label: `Go to ${firstTest.label}`, onClick: onStartTest }}
      secondary={{ label: 'Stay on the dashboard', onClick: onDismiss }}
      onDismiss={onDismiss}
    />
  );
}

function Spotlight({ rect }) {
  if (!rect) {
    return <div className="fixed inset-0 bg-slate-950/68 dark:bg-black/78" aria-hidden="true" />;
  }
  const left = Math.max(4, rect.left - 5);
  const top = Math.max(4, rect.top - 5);
  return (
    <div
      aria-hidden="true"
      data-tour-spotlight=""
      className="fixed rounded-xl border-2 border-[#8f97ff] shadow-[0_0_0_9999px_rgb(2_6_23/0.68)] dark:border-[#b8bdff] dark:shadow-[0_0_0_9999px_rgb(0_0_0/0.78)]"
      style={{
        left,
        top,
        width: Math.min(window.innerWidth - 4, rect.right + 5) - left,
        height: Math.min(window.innerHeight - 4, rect.bottom + 5) - top,
      }}
    />
  );
}

/** The card's real height decides where it fits; an estimate made it cover its target. */
function useCardPosition(rect, stepId) {
  const cardRef = useRef(null);
  const [height, setHeight] = useState(220);
  useLayoutEffect(() => {
    if (cardRef.current?.offsetHeight) setHeight(cardRef.current.offsetHeight);
  }, [rect, stepId]);

  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const width = tourCardWidth(viewport.width);
  return [cardRef, { width, ...placeTourCard(rect, { width, height }, viewport) }];
}

export function TourStep({ step, index, total, rect, onBack, onNext, onDismiss, reduceMotion }) {
  const [cardRef, position] = useCardPosition(rect, step.id);
  return (
    <>
      <Spotlight rect={rect} />
      <section
        key={step.id}
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-tour-title"
        aria-describedby="product-tour-body"
        className={cn(PANEL, 'fixed p-4')}
        style={position}
      >
        <div className="flex items-center justify-between gap-3">
          <Pill tone="accent">{step.section}</Pill>
          <CloseButton onClick={onDismiss} className="-my-1 -mr-1.5" />
        </div>
        <h2
          id="product-tour-title"
          className="mt-2 text-balance text-[15px] font-black tracking-tight text-slate-900 dark:text-white"
        >
          {step.title}
        </h2>
        <p
          id="product-tour-body"
          className={cn('mt-1 text-pretty text-[13px] font-medium leading-relaxed', MUTED)}
        >
          {step.body}
        </p>
        <div className={cn(WELL, 'mt-3 h-1 overflow-hidden rounded-full')} aria-hidden="true">
          <div
            className={cn(
              'h-full origin-left rounded-full bg-[#5a63df] dark:bg-[#8f97ff]',
              !reduceMotion && 'transition-[width] duration-200'
            )}
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className={cn(MICRO, MUTED)}>
            Step <span className={NUM}>{index + 1}</span> of <span className={NUM}>{total}</span>
          </p>
          <div className="flex items-center gap-1">
            {index > 0 && (
              <button
                type="button"
                onClick={onBack}
                className={cn(QUIET, 'h-10 px-2.5 text-[12px]')}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={onNext}
              autoFocus
              className={cn(PRIMARY, 'h-10 px-4 text-[12px]')}
            >
              Next <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
