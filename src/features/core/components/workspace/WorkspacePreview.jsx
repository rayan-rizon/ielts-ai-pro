import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowDown,
  Globe2,
  FilePenLine,
  Timer,
  Target,
  CalendarDays,
  FileCheck2,
  UsersRound,
  Headphones,
  MessagesSquare,
  AudioLines,
  ChartNoAxesCombined,
  Trophy,
  SpellCheck,
  Languages,
  LibraryBig,
  Sparkles,
  Layers,
} from 'lucide-react';
import { PANEL, TITLE } from '@/features/dashboard/components/primitives.jsx';
import { createPageUrl } from '@/utils';
import {
  Reading,
  Listening,
  Writing,
  Speaking,
  AnswerReview,
  Coach,
  PracticeLab,
  Analytics,
  Week,
  Assistant,
  Grammar,
  Vocabulary,
  Resources,
  Leaderboards,
  SpeakingPractice,
} from './Examples';
import { useWorkspaceMotion } from './useWorkspaceMotion';
import './workspace.css';
import { FriendTest, ListeningTrap, FeedbackLanguage } from './ReviewExamples';
import { previewLanguages } from './feedbackSamples';
import './transitions.css';
import './palette.css';

const practice = [
  {
    name: 'Reading',
    description: 'Find the exact line that supports each answer.',
    visual: Reading,
    anchor: 'sample-0',
    action: 'Explore Reading tests',
    path: '/cambridge-ielts-practice-tests',
  },
  {
    name: 'Listening',
    description: 'Replay the recording and check what you missed.',
    visual: Listening,
    anchor: 'sample-1',
    action: 'Explore Listening tests',
    path: '/cambridge-ielts-practice-tests',
  },
  {
    name: 'Writing',
    description: 'See which sentences need work and how to revise them.',
    visual: Writing,
    anchor: 'sample-2',
    action: 'Check my writing',
    path: '/ielts-writing-checker',
  },
  {
    name: 'Speaking',
    description: 'Record your answer and review fluency and pronunciation.',
    visual: Speaking,
    anchor: 'sample-3',
    action: 'Try Speaking practice',
    path: '/ielts-speaking-practice-ai',
  },
];
const review = [
  {
    name: 'Test with a friend',
    description: 'Share a Reading or Listening test link, start together, and compare bands.',
    icon: UsersRound,
    visual: FriendTest,
    anchor: 'test-with-friend',
  },
  {
    name: 'Listening traps',
    description: 'Replay the key moment and see why the first answer you heard was misleading.',
    icon: Headphones,
    visual: ListeningTrap,
    anchor: 'listening-traps',
  },
  {
    name: 'Feedback in ' + previewLanguages.length + ' languages',
    description:
      'Preview Writing and Speaking explanations across ' +
      previewLanguages.length +
      ' supported languages.',
    icon: MessagesSquare,
    visual: FeedbackLanguage,
    interactive: true,
    anchor: 'feedback-languages',
  },
  {
    name: 'Answer review',
    description: 'See which question types cost you marks.',
    icon: FileCheck2,
    visual: AnswerReview,
  },
  {
    name: 'AI Coach',
    description: 'Ask Ava how to avoid repeating a mistake.',
    icon: Sparkles,
    visual: Coach,
  },
  {
    name: 'Practice Lab',
    description: 'Practice just the question type you missed.',
    icon: Target,
    visual: PracticeLab,
  },
];
const planning = [
  {
    name: 'Analytics',
    description: 'Compare band estimates across attempts to spot weak skills.',
    icon: ChartNoAxesCombined,
    visual: Analytics,
  },
  {
    name: 'Study Plan',
    description: 'Plan daily tasks around your results and exam date with Pro or Premium.',
    icon: CalendarDays,
    visual: Week,
    anchor: 'study-week',
  },
];
const tools = [
  {
    name: 'AI Reading Assistant',
    description: 'Simplify a tricky sentence or translate it as you read.',
    icon: Languages,
    visual: Assistant,
  },
  {
    name: 'Grammar Lab',
    description: 'See why a sentence is wrong, then practice the rule.',
    icon: SpellCheck,
    visual: Grammar,
  },
  {
    name: 'Vocabulary',
    description: 'Revisit saved words at spaced intervals to remember them.',
    icon: Layers,
    visual: Vocabulary,
  },
  {
    name: 'Resources',
    description: 'Learn a strategy for each skill with step-by-step guides.',
    icon: LibraryBig,
    visual: Resources,
  },
  {
    name: 'Leaderboards',
    description: 'See how your study activity compares with other learners.',
    icon: Trophy,
    visual: Leaderboards,
  },
  {
    name: 'Speaking practice',
    description: 'Use a Part 2 cue card to plan and record a short talk.',
    icon: AudioLines,
    visual: SpeakingPractice,
  },
];

function LearnerTrust() {
  return (
    <aside className="ws-trust" aria-label="About IELTS Ai Pro">
      <div className="ws-wrap">
        <div className="ws-reach">
          <span className="ws-globe">
            <Globe2 size={38} strokeWidth={1.45} aria-hidden="true" />
          </span>
          <div>
            <strong>90+ countries</strong> Learners worldwide use IELTS Ai Pro
          </div>
        </div>
        <div className="ws-standard">
          <FilePenLine size={27} aria-hidden="true" />
          <div>
            <strong>From draft to revision</strong>Compare a sample essay line with the edit.
          </div>
        </div>
        <a href="#sample-feedback">
          View writing feedback <ArrowDown size={16} aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}

function WritingPreview() {
  return (
    <div className="ws-demo" id="sample-feedback">
      <div className="ws-demo-copy">
        <span>Writing · Task 2</span>
        <h3>See what to change in your essay</h3>
        <p>
          Get an estimated band and specific edits for your own writing. Practice scores are not
          official IELTS results.
        </p>
        <Link className="ws-start" to="/ielts-writing-checker">
          Check my writing <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <figure className={PANEL + ' ws-report'}>
        <figcaption>
          <Sparkles size={17} aria-hidden="true" /> Sample feedback · Task Response
        </figcaption>
        <blockquote>
          Night buses are <mark>very useful.</mark>
        </blockquote>
        <p>Explain who benefits and how. A concrete example makes your point clearer.</p>
        <div>
          <strong>Suggested revision</strong>Night buses help nurses get home after late shifts
          without paying for a taxi.
        </div>
      </figure>
    </div>
  );
}

function Showcase({ id, title, intro, items, children }) {
  return (
    <section id={id} aria-labelledby={id + '-heading'}>
      <div className="ws-wrap">
        <h2 id={id + '-heading'}>{title}</h2>
        <p>{intro}</p>
        <div className="ws-grid">
          {items.map(
            ({
              name,
              description,
              icon: Icon,
              visual: Visual,
              anchor,
              action,
              path,
              interactive,
            }) => (
              <article className={PANEL + ' ws-card'} key={name} id={anchor}>
                <div className="ws-art" aria-hidden={interactive ? undefined : true}>
                  <Visual />
                </div>
                <div className="ws-caption">
                  {Icon && <Icon size={22} aria-hidden="true" />}
                  <div>
                    <h3 className={TITLE}>{name}</h3>
                    <p>{description}</p>
                    {path && (
                      <Link className="ws-skill-link" to={path}>
                        {action}
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            )
          )}
        </div>
        {children}
      </div>
    </section>
  );
}

export default function WorkspacePreview() {
  const rootRef = useRef(null);
  const progressBarRef = useRef(null);
  useWorkspaceMotion({ rootRef, progressBarRef });
  return (
    <>
      {typeof document !== 'undefined' &&
        createPortal(
          <div ref={progressBarRef} className="ws-scroll-progress" aria-hidden="true" />,
          document.body
        )}
      <div ref={rootRef} className="workspace-v2">
        <LearnerTrust />
        <Showcase
          id="features"
          title="Four skills. One workspace."
          intro="Timed practice and AI feedback, side by side."
          items={practice}
        >
          <div className="ws-tests">
            <Timer aria-hidden="true" />
            <Link to="/cambridge-ielts-practice-tests">Full practice tests</Link>
            <span>Timed Reading and Listening</span>
            <Link className="ws-start" to={createPageUrl('SignUp')}>
              Start free test <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </Showcase>
        <Showcase
          id="how-it-works"
          title="Practice together. Review at your pace."
          intro="Compare results, understand mistakes and practice the skills you missed."
          items={review}
        >
          <WritingPreview />
        </Showcase>
        <Showcase
          id="progress"
          title="Know what to study next"
          intro="Track your results and choose a task for today."
          items={planning}
        />
        <Showcase
          id="study-tools"
          title="Build skills between tests"
          intro="Short, focused practice for the gaps in your routine."
          items={tools}
        />
      </div>
    </>
  );
}
