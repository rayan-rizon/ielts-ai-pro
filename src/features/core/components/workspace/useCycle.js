import { useState, useEffect, useRef, createContext, useContext } from 'react';
export const MotionPaused = createContext(false);
export function useCycle(count, delay = 3500) {
  const ref = useRef(null);
  const [frame, setFrame] = useState(0);
  const [active, setActive] = useState(false);
  const [manual, setManual] = useState(false);
  const paused = useContext(MotionPaused);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), {
      threshold: 0.2,
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!active) return;
    if (paused || manual) return;
    const timer = setInterval(() => setFrame((n) => (n + 1) % count), delay);
    return () => clearInterval(timer);
  }, [count, delay, active, paused, manual]);
  return {
    ref,
    frame,
    select: (n) => {
      setManual(true);
      setFrame(n);
    },
  };
}
