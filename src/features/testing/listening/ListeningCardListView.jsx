import React from 'react';
import TakeWithFriend from '@/features/testing/paired/TakeWithFriend';
import { cn } from '@/lib/cn';
import { Award } from 'lucide-react';
import {
  computeAccessLock,
  computeProgress,
  buildLinkTarget,
  resolveLinkConfig,
} from './testCardHelpers';
import { TestRowAction } from './ListeningCardComponents';
import {
  BookProgress,
  ROW_ICON_BTN,
  TestRowStatus,
} from '@/features/testing/shared/testCard/BookCardParts';
import { MUTED, PANEL, TITLE, WELL } from '@/features/dashboard/components/primitives';

function getTestName(test) {
  const num = test.cambridge_test_number || test.title.match(/Test\s*(\d+)/i)?.[1] || '1';
  return `Test ${num}`;
}

function resolveTestState(test, sessions, userData, isAdmin) {
  const testSession = sessions.find((s) => s.passage_id === test.id);
  const startLocked = computeAccessLock(test, userData, isAdmin);
  const isCompleted = !!testSession?.is_completed;
  const isResuming = !!testSession && !isCompleted;
  const isLocked = startLocked && !testSession;
  return { testSession, isLocked, startLocked, isCompleted, isResuming };
}

function BookTestRow({ test, sessions, userData, isAdmin, questionCounts }) {
  const { testSession, isLocked, startLocked, isCompleted, isResuming } = resolveTestState(
    test,
    sessions,
    userData,
    isAdmin
  );
  const testName = getTestName(test);

  // Bug fix: this used to pass `test` straight into resolveLinkConfig where a URL
  // string was expected, so the row link rendered as `to={[object Object]}`.
  const linkTo = buildLinkTarget({
    isResuming,
    isCompleted,
    session: isResuming ? testSession : undefined,
    completedSession: isCompleted ? testSession : undefined,
    test,
  });
  const { ContainerLink, linkProps } = resolveLinkConfig(isLocked, linkTo);
  const progress = computeProgress(testSession, test, questionCounts[test.id] || 40);

  return (
    <div className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
      <ContainerLink {...linkProps} className="block min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">
          {testName}
        </span>
        <TestRowStatus
          test={test}
          isLocked={isLocked}
          isCompleted={isCompleted}
          isResuming={isResuming}
          progress={progress}
          score={testSession?.score}
        />
      </ContainerLink>

      <div className="flex shrink-0 items-center gap-1">
        <TestRowAction
          startLocked={startLocked}
          isLocked={isLocked}
          isResuming={isResuming}
          isCompleted={isCompleted}
          testSession={testSession}
          test={test}
        />
        <TakeWithFriend
          test={test}
          type="listening"
          isLocked={startLocked}
          compact
          className={ROW_ICON_BTN}
        />
      </div>
    </div>
  );
}

export default function ListeningCardListView({
  group,
  sessions,
  userData,
  isAdmin,
  questionCounts,
}) {
  return (
    <div className={cn(PANEL, 'flex h-full flex-col p-4')}>
      <div className="mb-1 flex items-center justify-between gap-3 border-b border-[#eceafa] pb-3 dark:border-white/[0.07]">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              WELL,
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e2f0] dark:border-white/10'
            )}
          >
            <Award className="h-4 w-4 text-[#5a63df] dark:text-[#afb5ff]" />
          </div>
          <div className="min-w-0">
            <h4 className={cn(TITLE, 'truncate text-sm')}>{group.label}</h4>
            <p className={cn('truncate text-[11px] font-medium', MUTED)}>{group.subtitle}</p>
          </div>
        </div>
        <BookProgress tests={group.tests} sessions={sessions} />
      </div>

      <div className="flex flex-col divide-y divide-[#eceafa] dark:divide-white/[0.07]">
        {group.tests.map((test) => (
          <BookTestRow
            key={test.id}
            test={test}
            sessions={sessions}
            userData={userData}
            isAdmin={isAdmin}
            questionCounts={questionCounts}
          />
        ))}
      </div>
    </div>
  );
}
