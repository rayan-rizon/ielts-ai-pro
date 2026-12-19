import React from 'react';
import { Headphones } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useListeningTraps } from '../../context/ListeningTrapContext';

function hasOwnTrap(review, questionNumber, lastNumber) {
  const spansSeveral = lastNumber != null && Number(lastNumber) !== questionNumber;
  if (spansSeveral) return false;
  return review.traps.some((trap) => trap.number === questionNumber);
}

/**
 * A small headphones button beside a reviewed answer that has a listening
 * trap. Renders nothing while the test is in progress or for other questions.
 */
export default function ListeningTrapMarker({ number, lastNumber, className }) {
  const review = useListeningTraps();
  const questionNumber = Number(number);
  if (!review) return null;
  if (!hasOwnTrap(review, questionNumber, lastNumber)) return null;
  const isSelected = review.selected?.number === questionNumber;

  return (
    <button
      type="button"
      onClick={() => review.selectTrap(questionNumber)}
      aria-label={`Show trap for question ${questionNumber}`}
      aria-pressed={isSelected}
      data-trap-marker={questionNumber}
      title="Listening trap"
      className={cn(
        'inline-grid h-6 w-6 shrink-0 place-items-center rounded-full align-middle transition-[background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5a63df]',
        isSelected
          ? 'bg-[#5a63df] text-white ring-2 ring-[#5a63df]/30'
          : 'bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30',
        className
      )}
    >
      <Headphones size={12} aria-hidden="true" />
    </button>
  );
}
