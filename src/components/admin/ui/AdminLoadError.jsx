import { cn } from '@/lib/cn';
import { AdminButton, MUTED, PANEL, TITLE } from './primitives';

/** Shown in place of a page whose first request failed, so it never renders as zeros. */
export const AdminLoadError = ({ title, message, onRetry }) => (
  <div role="alert" className={cn(PANEL, 'max-w-md p-6')}>
    <p className={TITLE}>{title}</p>
    <p className={cn('mt-1 text-xs', MUTED)}>
      {message || 'The request failed. Check your connection and try again.'}
    </p>
    <AdminButton className="mt-3" onClick={onRetry}>
      Try again
    </AdminButton>
  </div>
);
