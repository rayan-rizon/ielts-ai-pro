// Daily owner notice for student seats that end within 7 days. Owners only; students are not
// emailed. The database decides what is due and records each seat end date once it is covered,
// so a retried run in the same window sends nothing twice.
import { sendEmail } from './resend.ts';
import { getInstitutionSeatExpiryTemplate } from './templates.ts';

// deno-lint-ignore no-explicit-any
type Db = { rpc: (fn: string, args: Record<string, unknown>) => any };

interface DueSeat {
  seat_id: string;
  email: string | null;
  name: string | null;
  tier: string;
  access_until: string;
}

interface DueInstitution {
  institution_id: string;
  institution_name: string;
  owner_email: string;
  seats: DueSeat[];
}

type Dispatch = Awaited<ReturnType<typeof sendEmail>>;

const delivered = (dispatch: Dispatch) =>
  !('error' in dispatch && dispatch.error) && !('skipped' in dispatch && dispatch.skipped);

// Keyed by institution and the exact seat end dates, so the provider drops a duplicate send.
const noticeKey = (row: DueInstitution) =>
  `institution-seat-expiry:${row.institution_id}:${row.seats
    .map((seat) => `${seat.seat_id}@${seat.access_until}`)
    .sort()
    .join(',')}`;

async function notifyOwner(db: Db, frontend: string, row: DueInstitution): Promise<Dispatch> {
  const template = getInstitutionSeatExpiryTemplate({
    institutionName: row.institution_name,
    ownerEmail: row.owner_email,
    workspaceUrl: `${frontend}/institution?institution=${encodeURIComponent(row.institution_id)}&tab=subscription&renew=1`,
    seats: row.seats,
  });
  const dispatch = await sendEmail({
    to: row.owner_email,
    type: 'institution_seat_expiry',
    ...template,
    idempotencyKey: noticeKey(row),
  });
  // Only a delivered email counts; a failed or skipped one is offered again next run.
  if (!delivered(dispatch)) return dispatch;
  const { error } = await db.rpc('institution_expiry_notices_mark', {
    p_institution: row.institution_id,
    p_seats: row.seats.map(({ seat_id, access_until }) => ({ seat_id, access_until })),
  });
  if (error) return { error: `Could not record seat expiry notice: ${error.message}` } as Dispatch;
  return dispatch;
}

// One institution's failure (a bad date, a network error) must not stop the others.
async function notifyOwnerSafely(db: Db, frontend: string, row: DueInstitution) {
  try {
    return await notifyOwner(db, frontend, row);
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) } as Dispatch;
  }
}

export async function sendInstitutionSeatExpiryNotices({
  db,
  frontend,
}: {
  db: Db;
  frontend: string;
}): Promise<Dispatch[]> {
  const { data, error } = await db.rpc('institution_expiry_notices_due', {});
  if (error) throw new Error(`Could not load institution seat expiry notices: ${error.message}`);
  const rows = ((data || []) as DueInstitution[]).filter((row) => row.seats?.length);
  const dispatches: Dispatch[] = [];
  for (const row of rows) dispatches.push(await notifyOwnerSafely(db, frontend, row));
  return dispatches;
}
