import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import PaidFeatureGate from '@/features/subscription/components/PaidFeatureGate';
import { trackAppEvent } from '@/lib/tracking';
import { saveResultFocusPlan } from '@/services/premiumAnalysisService';
import { FixFirstCard } from './FixFirstCard';
import { PaperTimeline } from './PaperTimeline';
import { ScoreTrendCard } from './ScoreTrendCard';
import { SkillShiftCard } from './SkillShiftCard';
import { WeekPlanCard } from './WeekPlanCard';
import { WorkHabitsCard } from './WorkHabitsCard';
import { buildPremiumAnalysis } from './premiumAnalysis';
import { deriveAnswerMap, hasTooFewAnswers } from './resultOverview';
import { deriveResultStats } from './resultStats';
import { useResultHistory } from './useResultHistory';

const GATES = {
  habits: {
    label: 'Working habits',
    title: 'See how you worked, not just what you scored',
    description:
      'Answer changes, second-guessing, flagged questions and blanks: the signals recorded during the test that explain why marks were lost.',
    benefits: [
      'Confidence and second-guessing read-outs',
      'Flagged and changed answers traced to marks',
    ],
  },
  skills: {
    label: 'Skill trends',
    title: 'See whether a weakness is new or permanent',
    description:
      'Compares every question type in this paper with the same types across your recent attempts, so a recurring weakness stops hiding behind one bad result.',
    benefits: ['Improving vs recurring per question type', 'Built from your last five attempts'],
  },
  trend: {
    label: 'Score trend',
    title: 'Track this module across every attempt',
    description:
      'Plot this result against your recent scores in the same module to see whether the band is genuinely moving.',
    benefits: ['Cross-test score patterns', 'Every scored attempt on one line'],
  },
  plan: {
    label: 'Advanced coaching',
    title: 'Turn this result into a longer-term plan',
    description:
      'Get a personalised seven-day recovery plan built from the mistakes above, and save it straight to your learning path.',
    benefits: ['Seven-day plan built from this result', 'Saves into your learning path'],
  },
};

/** Saving the plan, with the analytics and messages that go with it. */
function useSavedPlan({ sessionId, testType, analysis, track }) {
  const queryClient = useQueryClient();
  const [savedPathId, setSavedPathId] = React.useState(null);
  const mutation = useMutation({
    mutationFn: () =>
      saveResultFocusPlan({
        sessionId,
        testType,
        plan: analysis.plan,
        targetBand: analysis.target.targetBand,
      }),
    onSuccess: (result) => {
      setSavedPathId(result?.path_id || result?.pathId || true);
      queryClient.invalidateQueries({ queryKey: ['learningPath'] });
      track('premium_plan_saved', 'seven_day_plan');
      toast.success('Your seven-day recovery plan is ready.');
    },
    onError: (error) => toast.error(error?.message || 'The plan could not be saved.'),
  });
  return { saved: Boolean(savedPathId), saving: mutation.isPending, save: () => mutation.mutate() };
}

/**
 * Why the marks were lost: pace, the answers worth reopening, working habits
 * and how each skill is moving. What was lost belongs to the Overview tab.
 */
export function DetailedAnalysisTab({
  testResults,
  testData,
  userId,
  sessionId,
  targetBand,
  isPremium,
  onUpgrade,
  onReviewQuestion,
  testType = 'reading',
}) {
  const navigate = useNavigate();
  const viewedRef = React.useRef(false);
  const historyQuery = useResultHistory({ isPremium, userId, testType, sessionId });

  const analysis = React.useMemo(
    () =>
      buildPremiumAnalysis({
        testResults,
        testData,
        recentSessions: historyQuery.data || [],
        testType,
        targetBand: Number(targetBand) > Number(testResults.bandScore) ? targetBand : undefined,
      }),
    [testResults, testData, historyQuery.data, testType, targetBand]
  );
  const stats = React.useMemo(() => deriveResultStats(testResults), [testResults]);
  const { questions, groups } = React.useMemo(
    () => deriveAnswerMap(testResults, testType),
    [testResults, testType]
  );

  const hasHistory = analysis.dataAvailability.hasHistory;
  const track = (event, category, history = hasHistory) =>
    trackAppEvent(event, {
      module: testType,
      history_available: history,
      insight_category: category,
    });
  const plan = useSavedPlan({ sessionId, testType, analysis, track });

  React.useEffect(() => {
    if (!isPremium || viewedRef.current) return;
    viewedRef.current = true;
    trackAppEvent('premium_analysis_viewed', {
      module: testType,
      history_available: hasHistory,
      insight_category: 'score_recovery_coach',
    });
  }, [hasHistory, isPremium, testType]);

  const handleUpgrade = () => {
    track('premium_analysis_upgrade_clicked', 'free_teaser', false);
    onUpgrade?.();
  };
  const handleReview = (item) => {
    track('premium_analysis_review_clicked', item.bucket);
    onReviewQuestion?.(item.questionNumber);
  };
  const gate = { hasAccess: Boolean(isPremium), onUpgrade: handleUpgrade };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-3 p-3">
      <PaperTimeline
        testResults={testResults}
        testType={testType}
        groups={groups}
        isPremium={Boolean(isPremium)}
        onUpgrade={handleUpgrade}
        order={0}
      />
      <div className="grid flex-1 gap-3 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-[1fr_auto]">
        <FixFirstCard analysis={analysis} onReview={handleReview} order={1} />
        <PaidFeatureGate {...gate} {...GATES.habits}>
          <WorkHabitsCard
            testResults={testResults}
            errorBuckets={analysis.errorBuckets}
            questions={questions}
            stats={stats}
            tooFew={hasTooFewAnswers(stats)}
            testType={testType}
            order={2}
          />
        </PaidFeatureGate>
        <PaidFeatureGate {...gate} {...GATES.skills}>
          <SkillShiftCard analysis={analysis} loading={historyQuery.isLoading} order={3} />
        </PaidFeatureGate>
        <PaidFeatureGate {...gate} {...GATES.trend}>
          <ScoreTrendCard
            analysis={analysis}
            loading={historyQuery.isLoading}
            failed={historyQuery.isError}
            currentBand={testResults.bandScore}
            target={analysis.target.targetBand}
            order={4}
          />
        </PaidFeatureGate>
        <PaidFeatureGate {...gate} {...GATES.plan} className="md:col-span-2">
          <WeekPlanCard
            className="md:col-span-2"
            analysis={analysis}
            testType={testType}
            sessionId={sessionId}
            saving={plan.saving}
            saved={plan.saved}
            onSave={plan.save}
            onViewPlan={() => navigate('/learning-path')}
            onReview={handleReview}
            order={5}
          />
        </PaidFeatureGate>
      </div>
    </div>
  );
}
