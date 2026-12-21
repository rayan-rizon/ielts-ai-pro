import { createPageUrl } from '@/utils';
import { hasPaidAccess } from '@/features/subscription/config/contentAccess';

const START_STEP = {
  id: 'first-test',
  section: 'Start here',
  target: '[data-tour="skill-launcher"]',
  title: 'Take one test first',
  body: 'Pick any skill to begin. Your first scored test sets your starting band.',
};

const PROGRESS_STEP = {
  id: 'progress',
  section: 'Your progress',
  target: '[data-tour="dashboard-stats"]',
  title: 'See how far you are from your target',
  body: 'Your band, the gap to your target and your exam date. These fill in as you complete tests.',
};

const NEXT_UP_STEP = {
  id: 'next-up',
  section: 'What to do next',
  target: '[data-tour="dashboard-next-up"]',
  title: 'Not sure what to practise?',
  body: 'Check here. After each scored test, it lists what will help your band most.',
};

/** On a phone the sidebar is closed, so one stop on the menu button covers it. */
const MENU_STEP = {
  id: 'menu',
  section: 'Everything else',
  target: '[data-tour="menu-button"]',
  title: 'Find the rest in the menu',
  body: 'Open it for Mock Tests, Study plan, Practice Lab, Grammar Lab and Vocabulary.',
};

const sidebarSteps = (isPaid) => [
  {
    id: 'mock-tests',
    section: 'Full tests',
    target: '[data-tour="mock-tests"]',
    title: 'Practise like exam day',
    body: 'Mock Tests give you full IELTS tests, so you can check your band before the real exam.',
  },
  {
    id: 'learning-tools',
    section: 'Learning tools',
    target: '[data-tour="learning-tools"]',
    title: 'Fix your weak spots',
    body: 'Practice Lab trains one question type at a time. Grammar Lab and Vocabulary build the basics.',
  },
  {
    id: 'study-plan',
    section: isPaid ? 'Study plan' : 'Study plan · Pro',
    target: '[data-tour="learning-path"]',
    title: 'Follow a plan up to your exam',
    body: isPaid
      ? 'Your daily tasks, built around your exam date, target band and free time.'
      : 'Included in Pro: daily tasks built around your exam date, target band and free time.',
  },
];

/**
 * Every stop is on the dashboard. The tour points at things without opening
 * them, so a new student never lands on an empty or locked page part-way.
 */
export function buildProductTourSteps(user, { isMobile = false } = {}) {
  const isPaid = hasPaidAccess(user);
  return [
    START_STEP,
    PROGRESS_STEP,
    // Locked on the free plan: a padlock teaches a new student nothing.
    ...(isPaid ? [NEXT_UP_STEP] : []),
    ...(isMobile ? [MENU_STEP] : sidebarSteps(isPaid)),
  ];
}

const FIRST_TESTS = {
  reading: { label: 'Reading', href: createPageUrl('Reading') },
  listening: { label: 'Listening', href: createPageUrl('Listening') },
  writing: { label: 'Writing', href: createPageUrl('Writing') },
  speaking: { label: 'Speaking', href: createPageUrl('Speaking') },
};

/** Where the tour sends the student: the skill they called weakest at sign-up. */
export function getTourFirstTest(user) {
  const chosen = String(user?.weak_area || '').toLowerCase();
  return { ...(FIRST_TESTS[chosen] ?? FIRST_TESTS.reading), isChosen: chosen in FIRST_TESTS };
}
