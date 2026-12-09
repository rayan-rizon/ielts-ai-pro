import { describe, it, expect, vi, beforeEach } from 'vitest';

const sent = vi.hoisted(() => ({ emails: [] as Record<string, unknown>[] }));
vi.mock('../../../supabase/functions/_shared/resend.ts', () => ({
  sendEmail: vi.fn(async (email: Record<string, unknown>) => {
    sent.emails.push(email);
    return { success: true, id: 'email-id' };
  }),
}));

import {
  hashToken,
  sendInstitutionOwnerReminders,
} from '../../../supabase/functions/_shared/institutionInvitations';
import { getInstitutionInvitationTemplate } from '../../../supabase/functions/_shared/templates';

function fakeDb(due: unknown[], reissue: (args: Record<string, unknown>) => unknown) {
  const updates: Record<string, unknown>[] = [];
  const reissued: Record<string, unknown>[] = [];
  const db = {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'institution_owner_reminders_due') return { data: due, error: null };
      reissued.push(args);
      return reissue(args);
    }),
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: { name: 'Dhaka IELTS Centre' }, error: null }) }),
      }),
      update: (values: Record<string, unknown>) => ({
        eq: async () => {
          updates.push({ table, ...values });
          return { error: null };
        },
      }),
    })),
  };
  return { db, updates, reissued };
}

const invitation = {
  id: 'reminder-1',
  email: 'owner@example.test',
  institution_id: 'school',
  kind: 'owner',
  expires_at: '2027-01-09T10:00:00Z',
};

beforeEach(() => {
  sent.emails = [];
});

describe('institution owner reminders', () => {
  it('issues a fresh link per due owner and mentions the waiting pilot seats', async () => {
    const { db, updates, reissued } = fakeDb([{ invitation_id: 'first', pilot_seats: 5 }], () => ({
      data: invitation,
      error: null,
    }));
    const dispatches = await sendInstitutionOwnerReminders({
      db,
      frontend: 'https://www.ieltsai.pro',
    });
    expect(dispatches).toHaveLength(1);
    expect(reissued[0].p_invitation).toBe('first');
    expect(reissued[0].p_token_hash).toMatch(/^[0-9a-f]{64}$/);
    const email = sent.emails[0];
    expect(email.subject).toBe('Reminder: your institution invitation | IELTS AI Pro');
    expect(email.idempotencyKey).toBe('institution-invite:reminder-1');
    expect(email.text).toContain('5 free Pro seats are ready in your workspace');
    const link = String(email.text).match(/token=([A-Za-z0-9-]+)/)?.[1] as string;
    expect(await hashToken(link)).toBe(reissued[0].p_token_hash);
    expect(updates[0]).toMatchObject({ table: 'institution_invitations', delivery_error: null });
  });

  it('sends nothing when the database says the reminder is no longer due', async () => {
    const { db } = fakeDb([{ invitation_id: 'first', pilot_seats: 0 }], () => ({
      data: { id: null },
      error: null,
    }));
    expect(
      await sendInstitutionOwnerReminders({ db, frontend: 'https://www.ieltsai.pro' })
    ).toEqual([]);
    expect(sent.emails).toHaveLength(0);
  });

  it('counts a failed reissue as a failed dispatch instead of stopping the run', async () => {
    const { db } = fakeDb(
      [
        { invitation_id: 'broken', pilot_seats: 0 },
        { invitation_id: 'fine', pilot_seats: 0 },
      ],
      (args) =>
        args.p_invitation === 'broken'
          ? { data: null, error: { message: 'Invalid invitation' } }
          : { data: invitation, error: null }
    );
    const dispatches = await sendInstitutionOwnerReminders({
      db,
      frontend: 'https://www.ieltsai.pro',
    });
    expect(dispatches).toEqual([
      { error: 'Invalid invitation' },
      { success: true, id: 'email-id' },
    ]);
  });
});

describe('institution invitation email variants', () => {
  const base = {
    email: 'owner@example.test',
    institutionName: 'Centre',
    invitationUrl: 'https://www.ieltsai.pro/institution/accept?token=t',
    expiresAt: '2027-01-09T10:00:00Z',
  };
  it('keeps the first owner email unchanged apart from the pilot seat note', () => {
    const email = getInstitutionInvitationTemplate({ ...base, kind: 'owner', pilotSeats: 5 });
    expect(email.subject).toBe('Your institution invitation | IELTS AI Pro');
    expect(email.html).toContain('Pilot seats included');
  });
  it('never mentions pilot seats or reminders to students', () => {
    const email = getInstitutionInvitationTemplate({
      ...base,
      kind: 'student',
      reminder: true,
      pilotSeats: 5,
    });
    expect(email.subject).toBe('Your student invitation | IELTS AI Pro');
    expect(email.text).not.toContain('pilot');
    expect(email.html).not.toContain('Pilot seats');
  });
});
