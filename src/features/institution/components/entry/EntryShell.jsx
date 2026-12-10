import React from 'react';
import { cn } from '@/lib/cn';
import { PANEL } from '@/features/dashboard/components/primitives';
import InstitutionPublicLayout from '../InstitutionPublicLayout';
import { JourneyRail } from './JourneyRail';

// Every institution entry screen: the setup rail on the left, the one card for this step on the
// right. `wide` gives the request form room for two columns.
export function EntryShell({ journey, current, context, wide = false, showcase, children }) {
  // Plain sign-in has no journey: returning owners do not need setup steps. A showcase sits
  // beside the card in one joined frame instead.
  if (!journey && showcase)
    return (
      <InstitutionPublicLayout>
        <div
          style={{ viewTransitionName: 'institution-stage' }}
          className="mx-auto grid w-full max-w-[1080px] overflow-hidden rounded-[22px] border border-slate-200/95 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.05),0_22px_50px_-28px_rgba(15,23,42,0.22)] lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] dark:border-white/[0.09] dark:bg-[#121217] dark:shadow-none"
        >
          {showcase}
          <div className="flex items-center justify-center px-5 py-8 sm:px-10 lg:px-12 lg:py-14">
            <div className="w-full max-w-[390px]">{children}</div>
          </div>
        </div>
      </InstitutionPublicLayout>
    );
  if (!journey)
    return (
      <InstitutionPublicLayout>
        <div
          style={{ viewTransitionName: 'institution-stage' }}
          className="mx-auto w-full max-w-[480px] sm:pt-6"
        >
          {children}
        </div>
      </InstitutionPublicLayout>
    );
  return (
    <InstitutionPublicLayout>
      <div
        style={{ viewTransitionName: 'institution-stage' }}
        className={cn(
          'mx-auto grid w-full gap-4 lg:gap-0 lg:overflow-hidden lg:rounded-[22px] lg:border lg:border-slate-200/95 lg:bg-white lg:p-2 lg:shadow-[0_1px_2px_rgba(15,23,42,0.05),0_22px_50px_-28px_rgba(15,23,42,0.22)] dark:lg:border-white/[0.09] dark:lg:bg-[#121217] dark:lg:shadow-none',
          wide
            ? 'max-w-[1080px] lg:grid-cols-[310px_minmax(0,1fr)]'
            : 'max-w-[880px] lg:grid-cols-[290px_minmax(0,1fr)]'
        )}
      >
        <JourneyRail journey={journey} current={current} context={context} />
        <div className="flex w-full items-center justify-center lg:px-10 lg:py-8">
          <div className={cn('w-full', wide ? 'max-w-[600px]' : 'max-w-[440px]')}>{children}</div>
        </div>
      </div>
    </InstitutionPublicLayout>
  );
}

// The step's card. Headings inside stay the page's h1.
export function EntryCard({ className, children, ...props }) {
  return (
    <section className={cn(PANEL, 'rounded-2xl p-6 sm:p-9', className)} {...props}>
      {children}
    </section>
  );
}

export default EntryShell;
