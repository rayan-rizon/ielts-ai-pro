import React from 'react';
import { STATUS_LABELS } from '../services/history';
import { Pill } from '@/features/dashboard/components/primitives';

const TONES = {
  active: 'ok',
  paid: 'ok',
  waiting: 'warn',
  pending: 'warn',
  checking: 'warn',
  suspended: 'warn',
  invited: 'accent',
  revoked: 'fault',
  failed: 'fault',
};

export function StatusBadge({ status }) {
  return (
    <Pill
      tone={TONES[status] || 'neutral'}
      className="capitalize text-[10px] font-bold tracking-wide whitespace-nowrap shrink-0 px-2 py-0.5"
    >
      {STATUS_LABELS[status] || status}
    </Pill>
  );
}

export default StatusBadge;
