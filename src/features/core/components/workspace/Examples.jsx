import React, { useEffect, useRef, useState } from 'react';
import { Layers, Check, Search, Crown, Headphones, Mic, BookOpen, ArrowRight } from 'lucide-react';
import { NUM } from '@/features/dashboard/components/primitives.jsx';
import reading from './reading.webp';
import listening from './listening.webp';
import writing from './writing.webp';
import speaking from './speaking.webp';
import buddy from './study-buddy.webp';

function ObjectArt({ src }) {
  // Native lazy loading can fetch all four illustrations before a phone
  // paints the hero. Give each card a shorter head start as it approaches.
  const ref = React.useRef(null);
  const [ready, setReady] = React.useState(typeof IntersectionObserver === 'undefined');
  React.useEffect(() => {
    if (ready) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setReady(true);
      },
      { rootMargin: '240px' }
    );
    observer.observe(ref.current.parentElement);
    return () => observer.disconnect();
  }, [ready]);
  return <img ref={ref} className="ws-object" src={ready ? src : undefined} alt="" />;
}
function Wave({ bars = 30 }) {
  return (
    <div className="ws-wave">
      {Array.from({ length: bars }, (_, i) => (
        <i
          key={i}
          style={{
            height: 15 + 79 * Math.abs(Math.sin(i * 0.36) * Math.cos(i * 0.14)) + '%',
            animationDelay: -(i % 13) * 0.067 + 's',
          }}
        />
      ))}
    </div>
  );
}
export function Reading() {
  return (
    <>
      <div className="ws-paper ws-panel">
        <small>
          <Search size={13} /> Evidence
        </small>
        <i />
        <i />
        <b>after midnight</b>
        <i />
        <i />
        <i />
      </div>
      <ObjectArt src={reading} />
    </>
  );
}
export function Listening() {
  return (
    <>
      <div className="ws-panel ws-sound">
        <small>Departure time</small>
        <Wave />
        <div className="ws-track" />
        <span className={NUM}>
          <del>8:30</del> → <strong>8:15</strong>
        </span>
      </div>
      <ObjectArt src={listening} />
    </>
  );
}
export function Writing() {
  return (
    <>
      <div className="ws-panel ws-paper ws-essay">
        <i />
        <i />
        <del>very useful</del>
        <strong>
          <Check size={16} /> save money
        </strong>
        <i />
        <i />
      </div>
      <ObjectArt src={writing} />
    </>
  );
}
export function Speaking() {
  return (
    <>
      <div className="ws-orbit" />
      <Wave bars={32} />
      <ObjectArt src={speaking} />
      <div className="ws-speech-note">
        <Check size={15} /> Fluency · Link ideas
      </div>
    </>
  );
}

function useInView(ref, threshold = 0.15) {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return inView;
}

const ANSWER_DOTS = [true, true, true, false, true, true, true, true, false, true];

export function AnswerReview() {
  const cardRef = useRef(null);
  const inView = useInView(cardRef, 0.25);
  const [score, setScore] = useState(8);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!inView || hasAnimatedRef.current) return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      hasAnimatedRef.current = true;
      return undefined;
    }
    hasAnimatedRef.current = true;
    setScore(0);
    let current = 0;
    const timer = window.setInterval(() => {
      current += 1;
      setScore(current);
      if (current >= 8) window.clearInterval(timer);
    }, 90);
    return () => window.clearInterval(timer);
  }, [inView]);

  return (
    <div ref={cardRef} className="ws-panel ws-result ws-result-v2">
      <div className="ws-result-top">
        <div className="ws-score">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="35" />
            <circle
              className="ws-score-arc"
              cx="40"
              cy="40"
              r="35"
              pathLength="100"
              strokeDasharray="80 100"
            />
          </svg>
          <b className={NUM}>{score}/10</b>
        </div>
        <div className="ws-result-meta">
          <div className="ws-result-head">
            <b>Reading · Part 1</b>
            <span className="ws-pct-pill">80%</span>
          </div>
          <span className="ws-result-sub">Matching headings</span>
          <div className="ws-answer-dots" aria-label="8 correct, 2 missed">
            {ANSWER_DOTS.map((correct, i) => (
              <i
                key={i}
                className={correct ? 'is-ok' : 'is-miss'}
                style={{ '--dot-i': i }}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      </div>

      <div className="ws-result-foot">
        <strong className="ws-reveal">
          <Search size={14} aria-hidden="true" />
          Review 2 mistakes
        </strong>
        <span className={NUM}>Q4 · Q9</span>
      </div>
    </div>
  );
}

const COACH_HEAD = 'Give a specific example.';
const COACH_BODY = 'Night buses help nurses get home after late shifts.';
const COACH_FULL = `${COACH_HEAD} ${COACH_BODY}`;

export function Coach() {
  const cardRef = useRef(null);
  const inView = useInView(cardRef, 0.2);
  const [typedLen, setTypedLen] = useState(COACH_FULL.length);
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    if (!inView) {
      setStreaming(false);
      return undefined;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setTypedLen(COACH_FULL.length);
      return undefined;
    }

    let intervalId;
    let restartId;

    const startStream = () => {
      setTypedLen(0);
      setStreaming(true);
      let i = 0;
      intervalId = window.setInterval(() => {
        i += 1;
        setTypedLen(i);
        if (i >= COACH_FULL.length) {
          window.clearInterval(intervalId);
          setStreaming(false);
          restartId = window.setTimeout(startStream, 3200);
        }
      }, 28);
    };

    const startId = window.setTimeout(startStream, 320);
    return () => {
      window.clearTimeout(startId);
      window.clearTimeout(restartId);
      window.clearInterval(intervalId);
    };
  }, [inView]);

  const headText = COACH_FULL.slice(0, Math.min(typedLen, COACH_HEAD.length));
  const bodyText =
    typedLen > COACH_HEAD.length ? COACH_FULL.slice(COACH_HEAD.length + 1, typedLen) : '';

  return (
    <div ref={cardRef} className="ws-coach ws-coach-v2">
      <div className="ws-coach-prompt">
        <img loading="lazy" src={buddy} alt="" />
        <div>
          <small className="ws-coach-label">Ava · AI Coach</small>
          <span>“Public transport is useful.”</span>
        </div>
      </div>
      <div className="ws-panel ws-coach-stream" aria-live="polite">
        <div className="ws-reply-live">
          <strong>{headText}</strong>
          <span>
            {bodyText}
            <i
              className={streaming ? 'ws-stream-cursor is-active' : 'ws-stream-cursor'}
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </div>
  );
}

const LAB_CARDS = [
  {
    id: 'headings',
    title: 'Matching headings',
    meta: 'Reading · Set 3 of 6',
    done: 3,
    tip: 'Find the main idea',
  },
  {
    id: 'tfng',
    title: 'True / False / NG',
    meta: 'Reading · Set 4 of 6',
    done: 4,
    tip: 'Check exact claims',
  },
  {
    id: 'map',
    title: 'Map labeling',
    meta: 'Listening · Set 2 of 6',
    done: 2,
    tip: 'Follow directions',
  },
  {
    id: 'completion',
    title: 'Sentence completion',
    meta: 'Listening · Set 5 of 6',
    done: 5,
    tip: 'Match key synonyms',
  },
];

export function PracticeLab() {
  const deckRef = useRef(null);
  const inView = useInView(deckRef, 0.2);
  const [active, setActive] = useState(0);
  const [exiting, setExiting] = useState(null);
  const [paused, setPaused] = useState(false);

  const advance = () => {
    setExiting(active);
    setActive((i) => (i + 1) % LAB_CARDS.length);
  };

  useEffect(() => {
    if (paused || !inView) return undefined;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setActive((prev) => {
        setExiting(prev);
        return (prev + 1) % LAB_CARDS.length;
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [paused, inView]);

  useEffect(() => {
    if (exiting === null) return undefined;
    const clearTimer = window.setTimeout(() => setExiting(null), 640);
    return () => window.clearTimeout(clearTimer);
  }, [exiting]);

  return (
    <div
      ref={deckRef}
      className="ws-deck ws-deck-rotator"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={advance}
      role="button"
      tabIndex={0}
      aria-label="Cycle Practice Lab question types"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advance();
        }
      }}
    >
      {LAB_CARDS.map((card, idx) => {
        const offset = (idx - active + LAB_CARDS.length) % LAB_CARDS.length;
        const pos =
          idx === exiting
            ? 'exit'
            : offset === 0
              ? 'front'
              : offset === 1
                ? 'mid'
                : offset === 2
                  ? 'back'
                  : 'hidden';
        return (
          <div
            key={card.id}
            className={`ws-panel ws-lab-card is-${pos}`}
            aria-hidden={offset !== 0}
          >
            <Layers size={24} aria-hidden="true" />
            <b>{card.title}</b>
            <span>{card.meta}</span>
            <div className="ws-lab-bars">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} className={i < card.done ? 'is-done' : ''} />
              ))}
            </div>
            <small>{card.tip}</small>
          </div>
        );
      })}
    </div>
  );
}
export function Analytics() {
  return (
    <div className="ws-panel ws-history">
      <strong>
        Writing · Last 5 attempts <span>Est. band 6.5</span>
      </strong>
      <svg viewBox="0 0 320 116">
        <path
          stroke="currentColor"
          opacity=".24"
          strokeDasharray="4 4"
          d="M0 24H320M0 58H320M0 92H320"
        />
        <path
          className="ws-series"
          d="M9 92 C47 92 46 58 83 58 S122 92 160 92 S197 58 237 58 S270 24 310 24"
          pathLength="100"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle
          cx="310"
          cy="24"
          r="8"
          fill="currentColor"
          stroke="var(--ws-paper)"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
}
export function Week() {
  return (
    <div className="ws-panel ws-plan">
      <div>
        Today’s practice <strong>1 of 2 done</strong>
      </div>
      <div>
        <img loading="lazy" src={reading} alt="" /> Matching headings <Check size={20} />
      </div>
      <div>
        <img loading="lazy" src={writing} alt="" /> Task 2 examples <span>15 min</span>
      </div>
    </div>
  );
}
export function Assistant() {
  return (
    <div className="ws-panel ws-words">
      <small>
        <BookOpen size={16} /> Plain English
      </small>
      <div>
        Closed <b>owing to</b> flooding.
      </div>
      <div className="ws-reveal">
        <ArrowRight size={16} /> Closed <strong>because of</strong> flooding.
      </div>
    </div>
  );
}
export function Grammar() {
  return (
    <div className="ws-panel ws-fix">
      <small>Subject–verb agreement</small>
      <div>
        Each bus <del>have</del> <strong>has</strong> a ramp.
      </div>
      <span className="ws-reveal">“Each” takes a singular verb.</span>
    </div>
  );
}
export function Vocabulary() {
  return (
    <div className="ws-flash">
      <span>
        <small>Verb · /kəˈmjuːt/</small>commute
      </span>
      <span>
        <small>commute · verb</small>travel to work<small>I commute by train.</small>
      </span>
    </div>
  );
}
export function Resources() {
  return (
    <div className="ws-panel ws-guides">
      <small>
        <BookOpen size={16} /> Study guides
      </small>
      {[
        [BookOpen, 'Match headings'],
        [Headphones, 'Follow directions'],
        [Mic, 'Plan a Part 2 talk'],
      ].map(([Icon, label]) => (
        <div key={label}>
          <Icon size={16} />
          {label}
          <ArrowRight size={14} />
        </div>
      ))}
    </div>
  );
}
export function Leaderboards() {
  return (
    <div className="ws-standing">
      <small>Study activity · Sample ranking</small>
      <div className={'ws-ranks ' + NUM}>
        <b>
          2<small>You</small>
        </b>
        <b>
          <Crown size={22} />1
        </b>
        <b>3</b>
      </div>
    </div>
  );
}
export function SpeakingPractice() {
  return (
    <div className="ws-panel ws-record">
      <small>Part 2 · Cue card</small>
      <b>Describe a memorable trip.</b>
      <small className="ws-reveal">Where you went · Who joined you</small>
      <div>
        <Mic size={20} />
        <Wave bars={25} />
        <span className={NUM}>01:26</span>
      </div>
      <div className="ws-track" />
    </div>
  );
}
