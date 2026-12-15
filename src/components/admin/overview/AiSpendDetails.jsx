import { NUM } from '@/components/admin/ui/primitives';
import { cn } from '@/lib/cn';

const usd = (value, digits) => `$${Number(value ?? 0).toFixed(digits)}`;
const count = (value) => Number(value ?? 0).toLocaleString();

/** Cost per learner, plus a warning only when a real provider call has no recorded cost. */
export const AiSpendSummary = ({ aiCost }) => {
  const unpriced = Number(aiCost?.unpricedCalls ?? 0);
  return (
    <>
      <span className="block">{usd(aiCost?.perActiveUser, 3)} per active</span>
      {unpriced > 0 && (
        <span className="block text-[rgb(var(--signal-warn))]">
          {`${count(unpriced)} ${unpriced === 1 ? 'call' : 'calls'} not priced`}
        </span>
      )}
    </>
  );
};

const Row = ({ label, value }) => (
  <span className="flex items-baseline justify-between gap-4">
    <span>{label}</span>
    <span className={cn(NUM, 'font-bold')}>{value}</span>
  </span>
);

const breakdownRows = (aiCost) =>
  [
    {
      label: `Speaking turns (${count(aiCost?.speakingTurns)})`,
      value: usd(aiCost?.speakingTurnUsd, 3),
      shown: aiCost?.speakingTurns > 0,
    },
    {
      label: `Report help (${count(aiCost?.reportHelpCalls)})`,
      value: usd(aiCost?.reportHelpUsd, 3),
      shown: aiCost?.reportHelpCalls > 0,
    },
    {
      label: 'Calls not priced',
      value: `${count(aiCost?.unpricedCalls)} of ${count(aiCost?.providerCalls)}`,
      shown: aiCost?.providerCalls > 0,
    },
  ].filter((row) => row.shown);

/** The breakdown behind the headline, shown in the tile's info tooltip. */
export const AiSpendTip = ({ aiCost }) => {
  const rows = breakdownRows(aiCost);
  return (
    <span className="flex flex-col gap-1.5">
      <span>Estimated AI provider cost for this period, admin usage included.</span>
      {rows.length > 0 && (
        <span className="flex flex-col gap-1 border-y border-stone-200 py-1.5 dark:border-white/10">
          {rows.map((row) => (
            <Row key={row.label} label={row.label} value={row.value} />
          ))}
        </span>
      )}
      {aiCost?.unpricedCalls > 0 && (
        <span>Calls not priced have a missing cost, so real spend is higher.</span>
      )}
      {aiCost?.previousIncomplete && (
        <span>No trend yet: too many calls in the previous period have no recorded cost.</span>
      )}
      <span>Per active excludes admin usage and report help.</span>
    </span>
  );
};
