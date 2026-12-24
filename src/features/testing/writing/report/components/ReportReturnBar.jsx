import React from 'react';
import { ArrowLeft, FileText, PenLine } from 'lucide-react';
import { deskT } from '@/features/testing/report-desk/deskStrings';
import { QUIET_BUTTON } from './reportStyles';

const OTHER_VIEW = {
  edit: { to: 'question', label: 'questionShow', Icon: FileText },
  question: { to: 'edit', label: 'editEssay', Icon: PenLine },
};

// The editor around this bar is in English, whatever language the report is in.
const t = deskT('en');

/** Above the editor of a marked essay: the way back to its report, and the question. */
export function ReportReturnBar({ viewMode, onChange }) {
  const other = OTHER_VIEW[viewMode];
  return (
    <div className="border-b border-[#e4e2f0] bg-white px-3 py-1.5 dark:border-white/[0.07] dark:bg-[#131315] sm:px-4">
      <div className="mx-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2">
        <button type="button" className={QUIET_BUTTON} onClick={() => onChange('report')}>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t('backToReport')}
        </button>
        {other && (
          <button type="button" className={QUIET_BUTTON} onClick={() => onChange(other.to)}>
            <other.Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {t(other.label)}
          </button>
        )}
      </div>
    </div>
  );
}
