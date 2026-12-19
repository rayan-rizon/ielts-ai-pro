import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const ListeningTrapContext = createContext(null);

// After the paper switches part and scrolls to the question group, centre the
// blank itself, so a blank in a wide table is not left off-screen.
const REVEAL_DELAY_MS = 400;

function useRevealBlank(onNavigateToQuestion) {
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback(
    (number) => {
      onNavigateToQuestion?.(number);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const marker = document.querySelector(`[data-trap-marker="${number}"]`);
        marker?.scrollIntoView?.({ behavior: 'smooth', block: 'center', inline: 'center' });
      }, REVEAL_DELAY_MS);
    },
    [onNavigateToQuestion]
  );
}

/**
 * Review-only state for listening traps. Outside a provider every trap control
 * renders nothing, so the test-taking view is unchanged.
 *
 * Desktop: picking a trap opens it in the left panel and moves the paper to
 * its question. Phone: picking a trap opens a full-screen walkthrough; "see it
 * in the test" closes the walkthrough and leaves a way back.
 */
export function ListeningTrapProvider({ traps, isMobile, onNavigateToQuestion, children }) {
  const [selectedNumber, setSelectedNumber] = useState(null);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [returnOffered, setReturnOffered] = useState(false);
  // Bumped on every pick so the clip player restarts and plays again.
  const [playToken, setPlayToken] = useState(0);
  const revealBlank = useRevealBlank(onNavigateToQuestion);

  const selected = traps.find((trap) => trap.number === selectedNumber) ?? null;

  const selectTrap = useCallback(
    (number) => {
      if (!traps.some((trap) => trap.number === number)) return;
      setSelectedNumber(number);
      setPlayToken((token) => token + 1);
      setReturnOffered(false);
      if (isMobile) setWalkthroughOpen(true);
      else revealBlank(number);
    },
    [traps, isMobile, revealBlank]
  );

  const step = useCallback(
    (delta) => {
      const index = traps.findIndex((trap) => trap.number === selectedNumber);
      const next = traps[index + delta];
      if (next) selectTrap(next.number);
    },
    [traps, selectedNumber, selectTrap]
  );

  const startReview = useCallback(() => {
    const first = traps.find((trap) => trap.status === 'fell') ?? traps[0];
    if (first) selectTrap(first.number);
  }, [traps, selectTrap]);

  const close = useCallback(() => {
    setSelectedNumber(null);
    setWalkthroughOpen(false);
    setReturnOffered(false);
  }, []);

  const seeInTest = useCallback(() => {
    if (!selected) return;
    setWalkthroughOpen(false);
    setReturnOffered(true);
    revealBlank(selected.number);
  }, [selected, revealBlank]);

  const backToTraps = useCallback(() => {
    setReturnOffered(false);
    setWalkthroughOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      traps,
      isMobile,
      selected,
      selectedIndex: selected ? traps.indexOf(selected) : -1,
      playToken,
      walkthroughOpen,
      returnOffered,
      selectTrap,
      step,
      startReview,
      close,
      seeInTest,
      backToTraps,
    }),
    [
      traps,
      isMobile,
      selected,
      playToken,
      walkthroughOpen,
      returnOffered,
      selectTrap,
      step,
      startReview,
      close,
      seeInTest,
      backToTraps,
    ]
  );

  return <ListeningTrapContext.Provider value={value}>{children}</ListeningTrapContext.Provider>;
}

/** The trap review, or null outside a finished listening test. */
export function useListeningTraps() {
  const context = useContext(ListeningTrapContext);
  return context?.traps.length ? context : null;
}
