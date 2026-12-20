import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import InstitutionWorkspace, {
  InstitutionAdmin,
  PricingTable,
} from '../../features/institution/components/InstitutionWorkspace';

const state = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('../../features/institution/services/institutions', () => ({
  institutionRequest: (...args) => state.request(...args),
}));

const mockSchool = {
  id: 'school',
  name: 'Oxford English Academy',
  owner_email: 'owner@academy.org',
  contact_email: 'contact@academy.org',
  contact_phone: '+123456789',
  logo_url: 'https://example.com/logo.png',
  currency: 'USD',
  status: 'active',
  updated_at: '2026-10-01T00:00:00Z',
};

const mockDetailData = {
  institution: mockSchool,
  seats: [
    {
      id: 'seat-1',
      order_id: 'ord-1',
      recipient_email: 'alice@student.org',
      recipient_name: 'Alice Student',
      tier: 'pro',
      source: 'paid',
      status: 'active',
      access_until: '2026-11-01T00:00:00Z',
      activation_deadline: '2026-12-01T00:00:00Z',
    },
    {
      id: 'seat-2',
      order_id: 'ord-1',
      recipient_email: 'bob@student.org',
      recipient_name: 'Bob Student',
      tier: 'premium',
      source: 'complimentary',
      status: 'invited',
      access_until: '2026-11-01T00:00:00Z',
      activation_deadline: '2099-01-01T00:00:00Z',
      allocation_blocked: false,
    },
    {
      id: 'seat-3',
      order_id: 'ord-1',
      tier: 'pro',
      source: 'paid',
      status: 'available',
      activation_deadline: '2099-01-01T00:00:00Z',
      allocation_blocked: false,
    },
  ],
  orders: [
    {
      id: 'ord-1',
      tier: 'pro',
      quantity: 10,
      amount_minor: 9900,
      currency: 'USD',
      source: 'paid',
      status: 'paid',
      months: 1,
      access_days: 30,
      activation_deadline: '2099-01-01T00:00:00Z',
      created_at: '2026-10-01T00:00:00Z',
      invoice_url: 'https://example.com/inv',
      receipt_url: 'https://example.com/rec',
    },
  ],
  pricing: [
    {
      id: 'price-1',
      kind: 'default',
      tier: 'pro',
      months: 1,
      quantity: 1,
      currency: 'USD',
      amount: 9.99,
      enabled: true,
    },
  ],
};

beforeEach(() => {
  state.request.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('InstitutionWorkspace', () => {
  it('renders workspace overview with statistics and header', async () => {
    state.request.mockResolvedValue(mockDetailData);

    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=overview']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Oxford English Academy' });
    // The owner view lists setup steps and one seat ledger instead of four stat cards.
    const progress = screen.getByRole('region', { name: 'Setup progress' });
    expect(progress).toHaveTextContent('Students invited');
    expect(screen.getByRole('region', { name: 'Seat ledger' })).toHaveTextContent('To hand out');
    expect(screen.queryByRole('region', { name: 'Owner has not joined' })).not.toBeInTheDocument();
  });

  it('renders students tab and filters students list', async () => {
    state.request.mockResolvedValue(mockDetailData);

    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=students']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Oxford English Academy' });
    expect(screen.getByRole('heading', { name: 'Add students' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Email' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Alice Student')).toBeInTheDocument();
    expect(screen.getByText('bob@student.org')).toBeInTheDocument();

    const searchInput = screen.getByLabelText('Search students');
    fireEvent.change(searchInput, { target: { value: 'Alice' } });
    expect(screen.getByText('Alice Student')).toBeInTheDocument();
    expect(screen.queryByText('bob@student.org')).not.toBeInTheDocument();
  });

  it('invites a student by email from the free seats without choosing an allocation', async () => {
    state.request.mockResolvedValue(mockDetailData);
    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=students']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );
    await screen.findByRole('heading', { name: 'Add students' });
    expect(screen.queryByLabelText('Use seats from')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Student email'), {
      target: { value: 'new@student.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send invite' }));
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith('invite', {
        institution_id: 'school',
        email: 'new@student.org',
        name: '',
        order_id: 'ord-1',
      })
    );
  });

  it('Invite students in the header opens the email form, ready to type', async () => {
    state.request.mockResolvedValue(mockDetailData);
    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=overview']}>
        <InstitutionWorkspace institutionId="school" standalone />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Invite students' }));
    await screen.findByRole('heading', { name: 'Add students' });
    await waitFor(() => expect(screen.getByLabelText('Student email')).toHaveFocus());
  });

  it('points to Buy seats when no seat is free', async () => {
    state.request.mockResolvedValue({
      ...mockDetailData,
      seats: mockDetailData.seats.filter((seat) => seat.status !== 'available'),
    });
    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=students']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );
    expect(await screen.findByText('No free seats to hand out')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Email' })).not.toBeInTheDocument();
  });

  it('renders subscription buy seats tab and calculates price quote', async () => {
    state.request.mockImplementation(async (action) => {
      if (action === 'detail') return mockDetailData;
      if (action === 'price') {
        return {
          amount_minor: 9990,
          currency: 'USD',
          quantity: 10,
          pricing_kind: 'default',
        };
      }
      return {};
    });

    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=subscription']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Buy student seats' });
    // The price arrives on its own; no calculate step.
    expect((await screen.findAllByText('$99.90')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Continue to payment/ })).toBeEnabled();
  });

  it('renders billing tab with orders table', async () => {
    state.request.mockResolvedValue(mockDetailData);

    render(
      <MemoryRouter initialEntries={['/institution?institution=school&tab=billing']}>
        <InstitutionWorkspace institutionId="school" />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Orders & receipts' });
    expect(screen.getByText('Invoice')).toBeInTheDocument();
    expect(screen.getByText('Receipt')).toBeInTheDocument();
  });

  it('renders admin mode with management toolbar and pricing tab', async () => {
    state.request.mockResolvedValue(mockDetailData);

    render(
      <MemoryRouter initialEntries={['/admin?tab=institutions&section=pricing']}>
        <InstitutionWorkspace institutionId="school" admin />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Oxford English Academy' });
    expect(screen.getByRole('link', { name: /Owner view/ })).toHaveAttribute(
      'href',
      '/institution?institution=school'
    );
    // This fixture's owner has not joined, so the admin sees the resend prompt first.
    expect(screen.getByRole('region', { name: 'Owner has not joined' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resend owner invite' }));
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith('invite_owner', {
        institution_id: 'school',
        email: 'owner@academy.org',
      })
    );
    expect(screen.getByRole('button', { name: 'Grant free seats' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit institution' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Institution pricing' })).toBeInTheDocument();
  });

  it('pauses an institution only after confirmation and shows the paused state', async () => {
    let status = 'active';
    state.request.mockImplementation(async (action, payload) => {
      if (action === 'update') status = payload.status;
      return { ...mockDetailData, institution: { ...mockDetailData.institution, status } };
    });
    render(
      <MemoryRouter initialEntries={['/admin?tab=institutions']}>
        <InstitutionWorkspace institutionId="school" admin />
      </MemoryRouter>
    );
    await screen.findByRole('heading', { name: 'Oxford English Academy' });
    expect(screen.queryByRole('status', { name: 'Institution paused' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pause institution' }));
    expect(state.request).not.toHaveBeenCalledWith('update', expect.anything());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm pause' }));
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith('update', {
        institution_id: 'school',
        status: 'suspended',
        reason: 'Institution paused by platform admin',
      })
    );
    const notice = await screen.findByRole('status', { name: 'Institution paused' });
    expect(notice).toHaveTextContent('keep it until their seat ends');
    expect(screen.getByText('Paused')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'Resume institution' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm resume' }));
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith('update', {
        institution_id: 'school',
        status: 'active',
        reason: 'Institution resumed by platform admin',
      })
    );
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: 'Institution paused' })).not.toBeInTheDocument()
    );
  });
});

describe('PricingTable', () => {
  it('renders pricing rules correctly and handles edit click', () => {
    const onEdit = vi.fn();
    render(<PricingTable rules={mockDetailData.pricing} onEdit={onEdit} />);

    expect(screen.getByText('Standard price')).toBeInTheDocument();
    expect(screen.getByText('Pro')).toBeInTheDocument();
    expect(screen.getByText('$9.99')).toBeInTheDocument();

    const editBtn = screen.getByRole('button', { name: 'Edit' });
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledWith(mockDetailData.pricing[0]);
  });
});

describe('InstitutionAdmin', () => {
  it('renders institution list and allows toggling rollout gate', async () => {
    state.request.mockImplementation(async (action) => {
      if (action === 'list') {
        return {
          enabled: true,
          institutions: [mockSchool],
          pricing: mockDetailData.pricing,
        };
      }
      if (action === 'enable') {
        return { success: true };
      }
      return {};
    });

    render(
      <MemoryRouter initialEntries={['/admin?tab=institutions']}>
        <InstitutionAdmin />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Institutions' });
    expect(
      screen.getByRole('button', { name: 'Manage Oxford English Academy' })
    ).toBeInTheDocument();
    // The fixture has no owner yet, so the attention queue offers a one-click resend.
    const queue = screen.getByRole('region', { name: 'Needs attention' });
    expect(queue).toHaveTextContent('Oxford English Academy: owner has not joined');
    fireEvent.click(screen.getByRole('button', { name: 'Resend invite' }));
    await waitFor(() =>
      expect(state.request).toHaveBeenCalledWith('invite_owner', {
        institution_id: 'school',
        email: 'owner@academy.org',
        reason: 'Owner invitation resent from the attention queue',
      })
    );
    // The program-wide switch is gone: the system stays on.
    expect(
      screen.queryByRole('button', { name: /pause access|turn on access/i })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pricing' }));
    expect(
      await screen.findByRole('region', { name: 'Default and bulk pricing' })
    ).toBeInTheDocument();
  });
});
