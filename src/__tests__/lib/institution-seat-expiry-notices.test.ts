import { describe, it, expect, vi, beforeEach } from 'vitest';

const sent = vi.hoisted(() => ({
  emails: [] as Record<string, unknown>[],
  result: { success: true, id: 'email-id' } as Record<string, unknown>,
}));
vi.mock('../../../supabase/functions/_shared/resend.ts', () => ({
  sendEmail: vi.fn(async (email: Record<string, unknown>) => {
    sent.emails.push(email);
    return sent.result;
  }),
}));

import { sendInstitutionSeatExpiryNotices } from '../../../supabase/functions/_shared/institutionExpiryNotices';
import { getInstitutionSeatExpiryTemplate } from '../../../supabase/functions/_shared/templates';

const due = [
  {
    institution_id: 'school',
    institution_name: 'Dhaka IELTS Centre',
    owner_email: 'owner@example.test',
    seats: [
      {
        seat_id: 'seat-1',
        email: 'rina@example.test',
        name: 'Rina',
        tier: 'pro',
        access_until: '2026-12-15T08:00:00Z',
      },
      {
        seat_id: 'seat-2',
        email: 'karim@example.test',
        name: null,
        tier: 'premium',
        access_until: '2026-12-16T08:00:00Z',
      },
    ],
  },
];

function fakeDb(rows: unknown[], markError: { message: string } | null = null) {
  const marks: Record<string, unknown>[] = [];
  const db = {
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'institution_expiry_notices_due') return { data: rows, error: null };
      marks.push({ fn, ...args });
      return { data: 2, error: markError };
    }),
  };
  return { db, marks };
}

beforeEach(() => {
  sent.emails = [];
  sent.result = { success: true, id: 'email-id' };
});

describe('institution seat expiry notices', () => {
  it('emails the owner once per institution and records the covered end dates', async () => {
    const { db, marks } = fakeDb(due);
    const dispatches = await sendInstitutionSeatExpiryNotices({
      db,
      frontend: 'https://app.test',
    });
    expect(dispatches).toEqual([{ success: true, id: 'email-id' }]);
    expect(sent.emails).toHaveLength(1);
    const email = sent.emails[0];
    expect(email.to).toBe('owner@example.test');
    expect(email.type).toBe('institution_seat_expiry');
    expect(email.subject).toContain('2 student seats end within 7 days at Dhaka IELTS Centre');
    expect(email.text).toContain('Rina (rina@example.test): Pro, ends 15 Dec 2026');
    expect(email.text).toContain('karim@example.test: Premium, ends 16 Dec 2026');
    expect(email.text).toContain(
      'Renew these students: https://app.test/institution?institution=school&tab=subscription&renew=1'
    );
    expect(String(email.idempotencyKey)).toContain('seat-1@2026-12-15T08:00:00Z');
    expect(marks).toEqual([
      {
        fn: 'institution_expiry_notices_mark',
        p_institution: 'school',
        p_seats: [
          { seat_id: 'seat-1', access_until: '2026-12-15T08:00:00Z' },
          { seat_id: 'seat-2', access_until: '2026-12-16T08:00:00Z' },
        ],
      },
    ]);
  });

  it('does not record a notice the provider did not accept, so the next run retries', async () => {
    sent.result = { error: 'Resend down' };
    const { db, marks } = fakeDb(due);
    const dispatches = await sendInstitutionSeatExpiryNotices({ db, frontend: 'https://app.test' });
    expect(dispatches).toEqual([{ error: 'Resend down' }]);
    expect(marks).toEqual([]);
  });

  it('reports a failed record as a failed dispatch', async () => {
    const { db } = fakeDb(due, { message: 'permission denied' });
    const dispatches = await sendInstitutionSeatExpiryNotices({ db, frontend: 'https://app.test' });
    expect(dispatches).toEqual([
      { error: 'Could not record seat expiry notice: permission denied' },
    ]);
  });

  it('sends nothing when no seats are due', async () => {
    const { db } = fakeDb([]);
    expect(await sendInstitutionSeatExpiryNotices({ db, frontend: 'https://app.test' })).toEqual(
      []
    );
    expect(sent.emails).toEqual([]);
  });

  it('uses the singular for one seat, escapes names and caps the list', () => {
    const one = getInstitutionSeatExpiryTemplate({
      institutionName: 'A&B <Centre>',
      ownerEmail: 'owner@example.test',
      workspaceUrl: 'https://app.test/institution',
      seats: [due[0].seats[0]],
    });
    expect(one.subject).toBe('1 student seat ends within 7 days at A&B <Centre> | IELTS AI Pro');
    expect(one.html).toContain('A&amp;B &lt;Centre&gt;');
    expect(one.html).not.toContain('<Centre>');

    const many = getInstitutionSeatExpiryTemplate({
      institutionName: 'Big Centre',
      ownerEmail: 'owner@example.test',
      workspaceUrl: 'https://app.test/institution',
      seats: Array.from({ length: 30 }, (_, i) => ({
        email: `s${i}@example.test`,
        tier: 'pro',
        access_until: '2026-12-15T08:00:00Z',
      })),
    });
    expect(many.html).toContain('And 5 more.');
    expect(many.text).toContain('s29@example.test');
  });
});
