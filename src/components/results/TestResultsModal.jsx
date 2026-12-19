import React from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Brain,
  BadgeCheck,
  BarChart3,
  Zap,
  BookOpen,
  Download,
  LoaderCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { TooltipProvider } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { NUM } from '@/features/dashboard/components/primitives';

import ConfettiCelebration from '@/components/ConfettiCelebration';

// Tab components
import { OverviewTab } from './test-results-modal/OverviewTab';
import { DetailedAnalysisTab } from './test-results-modal/DetailedAnalysisTab';
import './test-results-modal/resultCard.css';
import { normalizeTestResults } from './test-results-modal/normalizeTestResults';
import { hasPaidAccess } from '@/features/subscription/config/contentAccess';
import AskAiCoachButton from '@/features/ai-coach/components/AskAiCoachButton';

function calculateCelebrationParams(score) {
  if (score >= 8.0) return { count: 110, theme: 'gold' };
  if (score >= 7.0) return { count: 78, theme: 'default' };
  if (score >= 6.0) return { count: 54, theme: 'default' };
  if (score >= 5.0) return { count: 36, theme: 'silver' };
  if (score >= 4.0) return { count: 24, theme: 'bronze' };
  return { count: 0, theme: 'default' };
}

/**
 * Left-hand status slot.
 *
 * Priority order, highest first: XP just earned this attempt, then paid-tier
 * status. `earnedXP` used to be threaded all the way in here as `_earnedXP`
 * and silently dropped — the number was calculated, awarded to the account,
 * and then never shown anywhere the learner could actually see it. Whenever
 * it's present this slot shows it instead of the generic status chip, since
 * "what you just earned" beats "what tier you're on" as the first thing to
 * read when a result opens.
 *
 * Colour now follows the shared signal tokens (`--signal-ok`) instead of a raw
 * Tailwind `emerald-*` ramp, and the icon moved from `Sparkles` — already the
 * app's shorthand for "AI-generated" everywhere else in this modal — to
 * `BadgeCheck`, which reads as "verified/unlocked" rather than "AI wrote this."
 */
const FooterStatus = ({ isPremium, earnedXP, handleUpgrade }) => {
  const totalXp = (Number(earnedXP?.xp) || 0) + (Number(earnedXP?.bonus) || 0);

  if (totalXp > 0) {
    return (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[rgb(var(--signal-ok)/0.30)] bg-[rgb(var(--signal-ok)/0.10)] text-[rgb(var(--signal-ok))]">
          <Zap className="h-4 w-4" strokeWidth={2.25} />
        </div>
        <div className="text-left">
          <p
            className={cn(
              NUM,
              'text-xs font-black uppercase tracking-wider leading-tight text-[rgb(var(--signal-ok))]'
            )}
          >
            +{totalXp} XP earned
          </p>
          <p className="text-xs font-semibold leading-tight text-slate-500 dark:text-slate-400">
            {earnedXP.bonus > 0
              ? `Includes a +${earnedXP.bonus} perfect bonus`
              : 'Added to your account'}
          </p>
        </div>
      </div>
    );
  }

  if (!isPremium) {
    return (
      <button
        type="button"
        onClick={handleUpgrade}
        className="group flex items-center gap-2 text-left"
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-200/60 bg-amber-50 text-amber-500 transition-transform group-hover:scale-105 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-400">
          <BadgeCheck className="h-3.5 w-3.5" />
        </div>
        <div>
          <p className="text-xs font-black uppercase tracking-wider leading-tight text-amber-600 dark:text-amber-400">
            Pro analysis
          </p>
          <p className="text-xs font-semibold leading-tight text-slate-500 dark:text-slate-400">
            Unlock all insights
          </p>
        </div>
      </button>
    );
  }

  return (
    <div className="hidden items-center gap-2.5 lg:flex">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[rgb(var(--signal-ok)/0.30)] bg-[rgb(var(--signal-ok)/0.10)] text-[rgb(var(--signal-ok))]">
        <BadgeCheck className="h-4 w-4" strokeWidth={2.25} />
      </div>
      <div className="text-left">
        <p className="text-xs font-black uppercase tracking-wider leading-tight text-[rgb(var(--signal-ok))]">
          Premium unlocked
        </p>
        <p className="text-xs font-semibold leading-tight text-slate-500 dark:text-slate-400">
          Full analysis visible
        </p>
      </div>
    </div>
  );
};

const ModalFooter = ({
  isPremium,
  earnedXP,
  handleUpgrade,
  onReviewAnswers,
  onClose,
  onDownloadPdf,
  isDownloadingPdf,
  sessionId,
  testType,
}) => (
  <div className="px-4 sm:px-5 py-3 bg-linear-to-b/srgb from-white to-[#faf9ff] dark:from-[#131315] dark:to-[#100f15] border-t border-[#e4e2f0] dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
    <div className="flex items-center gap-3">
      <FooterStatus isPremium={isPremium} earnedXP={earnedXP} handleUpgrade={handleUpgrade} />
    </div>

    <div className="flex items-center gap-2.5 w-full sm:ml-auto sm:w-auto">
      <AskAiCoachButton
        compact
        draft={`Explain the most important lesson from my completed ${testType} result. Use only evidence from this result.`}
        sourceReference={sessionId ? { type: 'test_session', id: sessionId } : null}
        className="h-11 flex-1 whitespace-nowrap px-2 sm:h-9 sm:flex-none sm:px-3"
      />
      <Button
        variant="outline"
        onClick={onDownloadPdf}
        disabled={isDownloadingPdf}
        aria-label={isDownloadingPdf ? 'Preparing PDF' : 'Download PDF'}
        className="h-11 w-11 px-0 sm:h-9 sm:w-auto sm:px-4 rounded-xl font-bold text-xs border-[#e4e2f0] dark:border-white/[0.09] bg-white dark:bg-white/[0.06] text-slate-900 dark:text-white hover:bg-[#f4f3fb] dark:hover:bg-white/[0.11] transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]"
      >
        {isDownloadingPdf ? (
          <LoaderCircle className="h-4 w-4 animate-spin sm:mr-1.5 sm:h-3.5 sm:w-3.5" />
        ) : (
          <Download className="h-4 w-4 sm:mr-1.5 sm:h-3.5 sm:w-3.5" />
        )}
        <span className="hidden sm:inline">
          {isDownloadingPdf ? 'Preparing...' : 'Download PDF'}
        </span>
      </Button>
      <Button
        onClick={onReviewAnswers}
        className="h-11 flex-1 sm:h-9 sm:min-w-[160px] sm:flex-none rounded-xl font-bold text-xs bg-[#5a63df] text-white hover:bg-[#4a52c9] active:scale-[0.96] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]"
      >
        Review answers
      </Button>
      <Button
        variant="outline"
        onClick={onClose}
        className="hidden h-9 lg:inline-flex lg:min-w-[100px] rounded-xl font-bold text-xs border-[#e4e2f0] dark:border-white/[0.09] bg-white dark:bg-white/[0.06] text-slate-900 dark:text-white hover:bg-[#f4f3fb] dark:hover:bg-white/[0.11] transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]"
      >
        Close
      </Button>
    </div>
  </div>
);

const ModalHeader = ({ testType, testMode, children }) => (
  <header className="px-4 sm:px-5 py-2 min-h-[56px] flex flex-col md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center gap-2 shrink-0 z-10 bg-linear-to-b/srgb from-white to-[#faf9ff] dark:from-[#131315] dark:to-[#100f15] border-b border-[#e4e2f0] dark:border-white/[0.07]">
    <div className="flex items-center gap-2.5 min-w-0 pr-12 md:pr-0">
      <div className="md:max-lg:hidden w-8 h-8 rounded-xl bg-[#5a63df]/10 border border-[#5a63df]/20 dark:bg-[#5a63df]/20 dark:border-[#5a63df]/30 text-[#5a63df] dark:text-[#a9afff] flex items-center justify-center shrink-0">
        <BookOpen className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <h2
          id={TITLE_ID}
          className="truncate text-base font-black tracking-tight text-slate-950 dark:text-white sm:text-lg"
        >
          IELTS {testType.charAt(0).toUpperCase() + testType.slice(1)} result
        </h2>
        <p className="text-xs leading-4 text-slate-500 dark:text-slate-400">
          {testMode === 'exam' ? 'Exam mode' : 'Practice mode'}
        </p>
      </div>
    </div>
    {children}
    <div className="hidden md:block" aria-hidden="true" />
  </header>
);

const TabsNav = ({ activeTab }) => {
  const tabs = [
    { value: 'overview', label: 'Overview', icon: BarChart3 },
    { value: 'analysis', label: 'Deep Analysis', icon: Brain },
  ];

  return (
    <div className="w-full md:w-[300px] lg:w-[340px] shrink-0 z-10">
      <TabsList className="grid w-full grid-cols-2 h-12 md:h-10 p-1 bg-[#f4f3fb] dark:bg-white/4 border border-[#e4e2f0] dark:border-white/[0.07] rounded-xl shadow-2xs relative">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.value;
          return (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className={cn(
                'relative flex items-center justify-center gap-2 h-10 md:h-8 px-3 text-[13px] rounded-lg transition-colors z-10 cursor-pointer select-none font-bold',
                isActive
                  ? 'text-white font-extrabold data-[state=active]:bg-transparent data-[state=active]:text-white shadow-none'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="activeModalTabIndicator"
                  initial={false}
                  transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                  className="absolute inset-0 bg-[#5a63df] rounded-lg shadow-xs -z-10"
                />
              )}
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>
    </div>
  );
};

// Main TestResultsModal component
function useCelebration(showResults, testResults, celebrate) {
  const [showCelebration, setShowCelebration] = React.useState(false);
  const [particleCount, setParticleCount] = React.useState(0);
  const [celebrationTheme, setCelebrationTheme] = React.useState('default');
  const hasCelebrated = React.useRef(false);
  const score = Number.parseFloat(testResults?.bandScore);

  React.useEffect(() => {
    if (!showResults) {
      hasCelebrated.current = false;
      setShowCelebration(false);
      return;
    }

    if (!celebrate || hasCelebrated.current || !Number.isFinite(score)) return;

    hasCelebrated.current = true;
    const { count, theme } = calculateCelebrationParams(score);
    if (count > 0) {
      setParticleCount(count);
      setCelebrationTheme(theme);
      setShowCelebration(true);
    }
  }, [celebrate, score, showResults]);

  return { showCelebration, particleCount, celebrationTheme, setShowCelebration };
}

const TITLE_ID = 'test-result-title';
// The shared panel slides up on every switch. Here that overflows the scroll area
// for 200ms, so a scrollbar flashes in and resizes every card.
const TAB_PANEL =
  'm-0 flex-1 flex-col focus-visible:outline-none data-[state=active]:flex data-[state=active]:animate-none!';
const TAB_BODY = 'flex min-h-full flex-1 flex-col';

/**
 * Which tabs are still on their first visit. Their entrance plays then, and
 * never again, so going back and forth between the tabs is instant.
 */
function useFirstVisits(activeTab) {
  const [left, setLeft] = React.useState({});
  const previous = React.useRef(activeTab);
  React.useEffect(() => {
    if (previous.current === activeTab) return;
    const done = previous.current;
    previous.current = activeTab;
    setLeft((tabs) => ({ ...tabs, [done]: true }));
  }, [activeTab]);
  return { overview: !left.overview, analysis: !left.analysis };
}

/** Focus moves into the result when it opens, and Escape closes it. */
function useDialogKeys(onClose) {
  const ref = React.useRef(null);
  const close = React.useRef(onClose);
  React.useEffect(() => {
    close.current = onClose;
  });
  React.useEffect(() => {
    const opener = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) close.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, []);
  return ref;
}

// Helper component to display inner modal content to keep complexity low
const ModalContent = React.memo(
  ({
    testResults,
    testData,
    userId,
    sessionId,
    targetBand,
    isPremium,
    earnedXP,
    testType,
    testMode,
    activeTab,
    setActiveTab,
    handleUpgrade,
    onReviewAnswers,
    onReviewQuestion,
    onClose,
    onDownloadPdf,
    isDownloadingPdf,
    listeningTraps,
  }) => {
    const firstVisit = useFirstVisits(activeTab);
    const dialogRef = useDialogKeys(onClose);
    return (
      // The app has no global TooltipProvider (the dashboard mounts its own), so
      // the modal supplies one — the panel primitives used inside render Radix
      // tooltips for their metric explainers and throw without it.
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={150}>
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="result-card relative bg-white dark:bg-[#08080a] border border-[#e4e2f0] dark:border-white/[0.08] rounded-[20px] shadow-2xl w-full max-w-[1440px] h-[96dvh] sm:h-[94dvh] sm:max-h-[880px] flex flex-col overflow-hidden focus:outline-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby={TITLE_ID}
            tabIndex={-1}
            ref={dialogRef}
          >
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close test results"
              onClick={onClose}
              className="absolute right-3.5 top-2.5 z-50 h-9 w-9 rounded-xl border border-[#e4e2f0] bg-white text-slate-500 transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#f4f3fb] hover:text-slate-950 active:scale-[0.96] dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/[0.11] dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </Button>

            <div className="relative flex-1 overflow-hidden bg-[#f8f8fb] dark:bg-[#08080a] flex flex-col">
              <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                className="flex-1 flex flex-col overflow-hidden"
              >
                <ModalHeader testType={testType} testMode={testMode}>
                  <TabsNav activeTab={activeTab} />
                </ModalHeader>

                <div className="flex flex-1 flex-col overflow-y-auto overscroll-contain custom-scrollbar [scrollbar-gutter:stable]">
                  <TabsContent value="overview" className={TAB_PANEL}>
                    <div className={cn(TAB_BODY, firstVisit.overview && 'rc-enter')}>
                      <OverviewTab
                        testResults={testResults}
                        testType={testType}
                        isPremium={isPremium}
                        userId={userId}
                        sessionId={sessionId}
                        targetBand={targetBand}
                        onOpenQuestion={onReviewQuestion}
                        onReviewAnswers={onReviewAnswers}
                        listeningTraps={listeningTraps}
                      />
                    </div>
                  </TabsContent>
                  <TabsContent value="analysis" className={TAB_PANEL}>
                    <div className={cn(TAB_BODY, firstVisit.analysis && 'rc-enter')}>
                      <DetailedAnalysisTab
                        testResults={testResults}
                        testData={testData}
                        userId={userId}
                        sessionId={sessionId}
                        targetBand={targetBand}
                        onUpgrade={handleUpgrade}
                        isPremium={isPremium}
                        testType={testType}
                        onReviewQuestion={onReviewQuestion}
                      />
                    </div>
                  </TabsContent>
                </div>
              </Tabs>
            </div>

            <ModalFooter
              isPremium={isPremium}
              earnedXP={earnedXP}
              handleUpgrade={handleUpgrade}
              onReviewAnswers={onReviewAnswers}
              onClose={onClose}
              onDownloadPdf={onDownloadPdf}
              isDownloadingPdf={isDownloadingPdf}
              sessionId={sessionId}
              testType={testType}
            />
          </motion.div>
        </TooltipProvider>
      </MotionConfig>
    );
  }
);

ModalContent.displayName = 'ModalContent';

export default function TestResultsModal({
  showResults,
  testResults,
  testData,
  sessionId,
  earnedXP,
  user,
  onClose,
  onReviewAnswers,
  onNavigateToQuestion,
  testType = 'reading', // 'reading' or 'listening'
  testMode = 'practice',
  celebrate = true,
  _dashboardUrl = '/dashboard',
  listeningTraps,
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState('overview');
  const [isDownloadingPdf, setIsDownloadingPdf] = React.useState(false);
  const normalizedResults = React.useMemo(
    () => normalizeTestResults(testResults, testType),
    [testResults, testType]
  );

  const isPremium = hasPaidAccess(user);

  const handleUpgrade = React.useCallback(() => {
    navigate('/pricing');
  }, [navigate]);

  const handleReviewQuestion = React.useCallback(
    (questionNumber) => {
      onClose?.();
      if (onNavigateToQuestion) {
        onNavigateToQuestion(questionNumber);
      } else {
        onReviewAnswers?.();
      }
    },
    [onClose, onNavigateToQuestion, onReviewAnswers]
  );

  const handleDownloadPdf = React.useCallback(async () => {
    if (isDownloadingPdf) return;

    setIsDownloadingPdf(true);
    try {
      const { downloadTestResultPdf } = await import('./test-results-modal/testResultPdf');
      downloadTestResultPdf({
        testResults: normalizedResults,
        testType,
        testTitle: testData?.title || testData?.name,
      });
      toast.success('Test result downloaded');
    } catch (error) {
      console.error(error);
      toast.error('Could not download the PDF', { description: 'Please try again in a moment.' });
    } finally {
      setIsDownloadingPdf(false);
    }
  }, [isDownloadingPdf, normalizedResults, testData, testType]);

  const { showCelebration, particleCount, celebrationTheme, setShowCelebration } = useCelebration(
    showResults,
    normalizedResults,
    celebrate
  );

  if (!showResults || !normalizedResults) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-md z-100 flex items-center justify-center p-2 sm:p-3 md:p-4 overflow-y-auto"
      >
        <ConfettiCelebration
          show={showCelebration}
          particleCount={particleCount}
          theme={celebrationTheme}
          onComplete={() => setShowCelebration(false)}
        />

        <ModalContent
          testResults={normalizedResults}
          testData={testData}
          userId={user?.id}
          sessionId={sessionId}
          targetBand={user?.target_band_score}
          isPremium={isPremium}
          earnedXP={earnedXP}
          testType={testType}
          testMode={testMode}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          handleUpgrade={handleUpgrade}
          onReviewAnswers={onReviewAnswers}
          onReviewQuestion={handleReviewQuestion}
          onClose={onClose}
          onDownloadPdf={handleDownloadPdf}
          isDownloadingPdf={isDownloadingPdf}
          listeningTraps={listeningTraps}
        />
      </motion.div>
    </AnimatePresence>
  );
}
