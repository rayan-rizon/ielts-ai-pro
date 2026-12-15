import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AiSpendSummary, AiSpendTip } from '@/components/admin/overview/AiSpendDetails';

const aiCost = {
  usd: 0.55,
  perActiveUser: 0.005,
  pricedCalls: 278,
  totalCalls: 344,
  reportHelpUsd: 0.007,
  reportHelpCalls: 29,
  speakingTurnUsd: 0.112,
  speakingTurns: 143,
  providerCalls: 421,
  unpricedCalls: 12,
};

describe('AI spend tile', () => {
  it('warns only about provider calls that ran without a cost', () => {
    render(<AiSpendSummary aiCost={aiCost} />);
    expect(screen.getByText('$0.005 per active')).toBeInTheDocument();
    expect(screen.getByText('12 calls not priced')).toBeInTheDocument();
  });

  it('does not treat cached or bookkeeping rows as missing costs', () => {
    render(<AiSpendSummary aiCost={{ perActiveUser: 0, pricedCalls: 278, totalCalls: 344 }} />);
    expect(screen.queryByText(/not priced/)).not.toBeInTheDocument();
  });

  it('keeps the breakdown in the tooltip', () => {
    render(<AiSpendTip aiCost={{ ...aiCost, previousIncomplete: true }} />);
    expect(screen.getByText('Speaking turns (143)')).toBeInTheDocument();
    expect(screen.getByText('$0.112')).toBeInTheDocument();
    expect(screen.getByText('Report help (29)')).toBeInTheDocument();
    expect(screen.getByText('12 of 421')).toBeInTheDocument();
    expect(screen.getByText(/No trend yet/)).toBeInTheDocument();
  });

  it('survives missing data', () => {
    render(<AiSpendTip />);
    expect(screen.queryByText(/not priced/)).not.toBeInTheDocument();
  });
});
