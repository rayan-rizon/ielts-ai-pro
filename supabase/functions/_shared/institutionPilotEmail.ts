// Approval of a self-serve request: tell the owner their free pilot seats are in the panel.
import { sendEmail } from './resend.ts';
import { getInstitutionPilotReadyTemplate } from './templates.ts';

export interface PilotReadyNotice {
  ownerEmail: string;
  institutionName: string;
  institutionId: string;
  pilotSeats: number;
  frontend: string;
}

export async function sendPilotReadyEmail(notice: PilotReadyNotice) {
  const template = getInstitutionPilotReadyTemplate({
    institutionName: notice.institutionName,
    pilotSeats: notice.pilotSeats,
    workspaceUrl: `${notice.frontend}/institution?institution=${encodeURIComponent(notice.institutionId)}`,
  });
  const dispatch = await sendEmail({
    to: notice.ownerEmail,
    type: 'institution_pilot_ready',
    ...template,
    idempotencyKey: `institution-pilot-ready:${notice.institutionId}`,
  });
  if ('error' in dispatch && dispatch.error)
    return 'Approved, but the email to the owner failed. They will see the seats in their panel.';
  return null;
}
