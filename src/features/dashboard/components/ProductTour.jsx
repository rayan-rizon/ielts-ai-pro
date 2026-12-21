import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useIsMobile } from '@/hooks/use-mobile';
import { TourFinish, TourStep, TourWelcome } from './ProductTourDialogs';
import useProductTour from '../hooks/useProductTour';
import useTourDialog from '../hooks/useTourDialog';
import useTourTarget from '../hooks/useTourTarget';
import { buildProductTourSteps, getTourFirstTest } from '../lib/productTourSteps';

function getFirstName(user) {
  const word = (user?.full_name || user?.username || '').trim().split(/[\s,]+/)[0];
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : '';
}

export default function ProductTour({ user }) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const reduceMotion = useReducedMotion();
  const steps = useMemo(() => buildProductTourSteps(user, { isMobile }), [user, isMobile]);
  const tour = useProductTour(user?.id, steps.length);
  const inSteps = tour.phase === 'steps';
  // The count changes if a phone is rotated past the breakpoint mid-tour.
  const index = Math.min(tour.index, steps.length - 1);
  const step = steps[index];

  const rect = useTourTarget(inSteps ? step.target : null, { alignToTop: isMobile, reduceMotion });
  const containerRef = useTourDialog({
    open: tour.phase !== 'closed',
    onClose: tour.close,
    onBack: inSteps && index > 0 ? tour.back : null,
    onNext: inSteps ? tour.next : null,
  });

  if (tour.phase === 'closed' || typeof document === 'undefined') return null;

  const firstTest = getTourFirstTest(user);
  const startFirstTest = () => {
    tour.close();
    navigate(firstTest.href);
  };

  return createPortal(
    <div ref={containerRef} className="fixed inset-0 z-[100]">
      {tour.phase === 'welcome' && (
        <TourWelcome
          firstName={getFirstName(user)}
          stops={steps.length}
          onStart={tour.begin}
          onDismiss={tour.close}
        />
      )}
      {inSteps && (
        <TourStep
          step={step}
          index={index}
          total={steps.length}
          rect={rect}
          onBack={tour.back}
          onNext={tour.next}
          onDismiss={tour.close}
          reduceMotion={reduceMotion}
        />
      )}
      {tour.phase === 'finish' && (
        <TourFinish firstTest={firstTest} onStartTest={startFirstTest} onDismiss={tour.close} />
      )}
    </div>,
    document.body
  );
}
