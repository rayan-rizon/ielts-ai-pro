import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useInstitutionList } from '../services/useInstitutionList';
import InstitutionWorkspace from '../components/InstitutionWorkspace';
import InstitutionLayout from '../components/InstitutionLayout';
import { AccessPaused, LoadError, NoInstitution } from '../components/workspace/PanelStates';
import { Skeleton } from '@/components/ui/skeleton';

const BLOCK =
  'rounded-xl border border-[#e4e2f0] bg-white dark:border-white/[0.07] dark:bg-white/[0.03]';

// Mirrors the workspace: identity header, setup steps, seat ledger.
export function InstitutionPanelSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-label="Loading your institution…">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <Skeleton className="h-12 w-12 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-56 rounded-lg" />
            <Skeleton className="h-3.5 w-40 rounded" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </div>
      <div className={`${BLOCK} h-40`} />
      <div className={`${BLOCK} h-56`} />
    </div>
  );
}

export default function InstitutionPanel() {
  const [params] = useSearchParams();
  const { isAdmin } = useAuth();
  const { data, error, load } = useInstitutionList(isAdmin);

  const selected =
    data?.institutions.find((i) => i.id === params.get('institution')) || data?.institutions[0];
  const available = Boolean(data && selected && (data.enabled || isAdmin));

  return (
    <InstitutionLayout
      institution={selected}
      institutions={data?.institutions}
      preview={isAdmin}
      navigation={available}
    >
      {!data ? (
        <div role={error ? 'alert' : 'status'}>
          {error ? <LoadError message={error} onRetry={load} /> : <InstitutionPanelSkeleton />}
        </div>
      ) : !data.enabled && !isAdmin && selected ? (
        <AccessPaused />
      ) : !selected ? (
        <NoInstitution />
      ) : (
        <InstitutionWorkspace key={selected.id} institutionId={selected.id} standalone />
      )}
    </InstitutionLayout>
  );
}
