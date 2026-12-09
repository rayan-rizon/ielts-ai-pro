import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const state = vi.hoisted(() => ({ request: vi.fn(), auth: { user: null, loading: false } }));
vi.mock('@/features/institution/services/institutions', () => ({
  institutionRequest: state.request,
}));
vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ ...state.auth, refreshProfile: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}));
vi.mock('@/components/shared/DocumentHead', () => ({ default: () => null }));

import JoinInstitution from '@/features/institution/pages/JoinInstitution';
import { joinLinkState, normalizeJoinCode } from '@/features/institution/services/joinLinks';
import { JoinLinkPanel } from '@/features/institution/components/JoinLinkPanel';
import { AttentionQueue } from '@/features/institution/components/admin/AttentionQueue';
import { ownerInviteSummary, ownerStatus } from '@/features/institution/services/ownerInvites';
import { pricingGrid } from '@/features/institution/services/pricingGrid';

function renderJoin(path = '/institution/join?code=JQ7K-M2XA') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/institution/join" element={<JoinInstitution />} />
          <Route path="/signup" element={<p>Signup page</p>} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const preview = {
  institution_id: 'school',
  name: 'Dhaka IELTS Centre',
  tier: 'pro',
  months: null,
  access_days: 14,
  places_left: 3,
  unavailable: null,
  already_joined: false,
};

beforeEach(() => {
  state.request.mockReset();
  state.auth = { user: null, loading: false };
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

describe('join page', () => {
  it('normalizes pasted codes', () => {
    expect(normalizeJoinCode(' jq7k-m2xa ')).toBe('JQ7KM2XA');
  });

  it('sends signed-out students to sign up and remembers where to return', async () => {
    renderJoin();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Signup page')).toBeInTheDocument();
    expect(sessionStorage.getItem('auth_destination')).toBe('/institution/join?code=JQ7K-M2XA');
    expect(localStorage.getItem('auth_destination')).toBe('/institution/join?code=JQ7K-M2XA');
    expect(state.request).not.toHaveBeenCalled();
  });

  it('previews the institution and joins with the normalized code', async () => {
    state.auth = { user: { id: 'student' }, loading: false };
    state.request.mockImplementation(async (action) =>
      action === 'join_preview'
        ? preview
        : { institution_id: 'school', name: preview.name, status: 'active', already_joined: false }
    );
    renderJoin();
    expect(await screen.findByText('Pro access for 14 days')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Join Dhaka IELTS Centre' }));
    expect(await screen.findByText('You joined Dhaka IELTS Centre')).toBeInTheDocument();
    expect(screen.getByText('Your access is active now.')).toBeInTheDocument();
    expect(state.request).toHaveBeenCalledWith('join', { code: 'JQ7KM2XA' });
  });

  it('explains why a full or expired link cannot be used', async () => {
    state.auth = { user: { id: 'student' }, loading: false };
    state.request.mockResolvedValue({
      ...preview,
      unavailable: 'This join link has no places left',
    });
    renderJoin();
    expect(await screen.findByText(/no places left/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Join Dhaka/ })).not.toBeInTheDocument();
  });

  it('asks for a code when the link has none', async () => {
    renderJoin('/institution/join');
    fireEvent.change(screen.getByLabelText('Join code'), { target: { value: 'jq7km2xa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    );
  });
});

describe('join link panel', () => {
  const institution = { id: 'school', name: 'Dhaka IELTS Centre', status: 'active' };
  const allocations = [
    { id: 'pilot', tier: 'pro', months: null, access_days: 14, source: 'complimentary' },
  ];
  const seats = [
    { id: 's1', order_id: 'pilot', status: 'available' },
    { id: 's2', order_id: 'pilot', status: 'available' },
    { id: 's3', order_id: 'pilot', status: 'active' },
  ];
  const live = {
    id: 'link',
    code: 'JQ7KM2XA',
    used_count: 1,
    max_uses: 2,
    expires_at: '2099-01-01T00:00:00Z',
    revoked_at: null,
  };

  it('creates a link for all free seats by default and can turn one off', async () => {
    const act = vi.fn().mockResolvedValue({ id: 'new' });
    render(
      <JoinLinkPanel
        institution={institution}
        allocations={allocations}
        seats={seats}
        joinLinks={[live]}
        act={act}
        busy={false}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }));
    expect(act).toHaveBeenCalledWith('join_link_create', {
      order_id: 'pilot',
      max_uses: 2,
      expires_in_days: 14,
    });
    expect(screen.getByText('JQ7KM2XA')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')).toContain(
      encodeURIComponent('/institution/join?code=JQ7KM2XA')
    );
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(act).toHaveBeenCalledWith('join_link_revoke', { join_link_id: 'link' });
  });

  it('labels links that can no longer be used', () => {
    expect(joinLinkState({ ...live, revoked_at: '2026-01-01' }).label).toBe('Turned off');
    expect(joinLinkState({ ...live, used_count: 2 }).label).toBe('Full');
    expect(joinLinkState({ ...live, expires_at: '2000-01-01' }).label).toBe('Expired');
    expect(joinLinkState(live).live).toBe(true);
  });

  it('says when no allocation has free seats', () => {
    render(
      <JoinLinkPanel
        institution={institution}
        allocations={allocations}
        seats={[seats[2]]}
        joinLinks={[]}
        act={vi.fn()}
        busy={false}
      />
    );
    expect(screen.getByText(/No allocation has free seats/)).toBeInTheDocument();
  });
});

describe('owner invitation status for admins', () => {
  const now = Date.parse('2026-12-10T00:00:00Z');
  const waiting = {
    id: 'school',
    name: 'Dhaka IELTS Centre',
    status: 'active',
    owner_auth_id: null,
    owner_invitation: {
      first_sent_at: '2026-12-07T00:00:00Z',
      expires_at: '2027-01-06T00:00:00Z',
      reminder_count: 1,
      delivery_error: null,
    },
  };
  it('summarises age, reminders and expiry', () => {
    expect(ownerInviteSummary(waiting, now)).toMatch(
      /^Invited 3 days ago · 1 reminder sent · expires /
    );
    expect(ownerInviteSummary({ ...waiting, owner_invitation: null }, now)).toBe(
      'No working invitation. Resending gives the owner 30 more days.'
    );
  });
  it('labels owner status for the institutions table', () => {
    expect(ownerStatus(waiting, now)).toEqual({ tone: 'warn', label: 'Invite sent' });
    expect(ownerStatus({ ...waiting, owner_invitation: null }, now).label).toBe('Invite expired');
    expect(ownerStatus({ ...waiting, owner_auth_id: 'u' }, now).label).toBe('Owner joined');
  });
  it('queues requests first, then owners who have not joined, with a direct resend', () => {
    const onResend = vi.fn();
    const onReviewRequests = vi.fn();
    render(
      <AttentionQueue
        institutions={[waiting, { ...waiting, id: 'joined', name: 'Joined', owner_auth_id: 'u' }]}
        pendingCount={2}
        resendingId={null}
        onReviewRequests={onReviewRequests}
        onOpen={vi.fn()}
        onResend={onResend}
      />
    );
    expect(screen.getByText('Needs attention ·', { exact: false })).toHaveTextContent('3');
    expect(screen.queryByText(/Joined: owner/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Resend invite' }));
    expect(onReviewRequests).toHaveBeenCalled();
    expect(onResend).toHaveBeenCalledWith(waiting);
  });
  it('renders nothing when nothing needs attention', () => {
    const { container } = render(
      <AttentionQueue institutions={[]} pendingCount={0} enabled onOpen={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('global pricing grid', () => {
  // `${kind} ${tier} ${months} ${currency} ${quantity} ${amount}`, plus any overrides.
  const rule = (spec, extra = {}) => {
    const [kind, tier, months, currency, quantity, amount] = spec.split(' ');
    return {
      id: spec,
      institution_id: null,
      kind,
      tier,
      months: Number(months),
      currency,
      quantity: Number(quantity),
      amount: Number(amount),
      enabled: true,
      ...extra,
    };
  };

  it('groups by currency with plan rows and bulk threshold columns', () => {
    const grid = pricingGrid([
      rule('default premium 1 USD 1 14.99'),
      rule('default pro 1 USD 1 9.99'),
      rule('bulk pro 1 USD 50 8.49'),
      rule('bulk pro 1 USD 10 8.99'),
      rule('default pro 1 BDT 1 699'),
      rule('override pro 1 USD 1 5', { institution_id: 'school' }),
    ]);
    expect(grid.map((g) => g.currency)).toEqual(['BDT', 'USD']);
    const usd = grid[1];
    expect(usd.thresholds).toEqual([10, 50]);
    expect(usd.rows.map((r) => r.key)).toEqual(['pro-1', 'premium-1']);
    expect(usd.rows[0].bulk[50].amount).toBe(8.49);
    expect(usd.rows[1].bulk[10]).toBeUndefined();
  });
});
