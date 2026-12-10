import React from 'react';
import { Button } from '@/components/ui/button';

const ROW_ACTION =
  'h-7 px-2 text-xs font-semibold text-[#4d56cf] hover:bg-[#5a63df]/[0.07] hover:text-[#3b44b5] dark:text-[#bfc3ff] dark:hover:text-white';
const ROW_DANGER =
  'h-7 px-2 text-xs font-semibold text-[rgb(var(--signal-fault))] hover:bg-[rgb(var(--signal-fault)/0.08)] hover:text-[rgb(var(--signal-fault))]';

function InvitedActions({ seat, busy, usable, statusActive, act, open }) {
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className={ROW_ACTION}
        disabled={busy || !usable(seat) || !statusActive}
        onClick={() =>
          act('invite', {
            seat_id: seat.id,
            email: seat.recipient_email,
            name: seat.recipient_name,
          })
        }
      >
        Resend
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={ROW_ACTION}
        onClick={() => open('invite', 'Reassign unused seat', { seat })}
      >
        Reassign
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={ROW_DANGER}
        disabled={busy}
        onClick={() => act('cancel', { seat_id: seat.id })}
      >
        Cancel invite
      </Button>
    </>
  );
}

function AdminActions({ seat, open }) {
  return (
    <>
      {['active', 'expired'].includes(seat.status) && (
        <Button
          variant="ghost"
          size="sm"
          className={ROW_ACTION}
          onClick={() => open('extend', 'Extend student access', { seat })}
        >
          Extend
        </Button>
      )}
      {seat.status === 'waiting' && (
        <Button
          variant="ghost"
          size="sm"
          className={ROW_ACTION}
          onClick={() => open('release', 'Release waiting seat', { seat })}
        >
          Release
        </Button>
      )}
      {seat.activated_at && seat.status === 'active' && (
        <Button
          variant="ghost"
          size="sm"
          className={ROW_ACTION}
          onClick={() => open('correct', 'Correct seat recipient', { seat })}
        >
          Correct
        </Button>
      )}
      {seat.status !== 'revoked' && (
        <Button
          variant="ghost"
          size="sm"
          className={ROW_DANGER}
          onClick={() => open('revoke', 'Revoke student access', { seat })}
        >
          Revoke
        </Button>
      )}
    </>
  );
}

export function StudentRowActions({ seat, admin, busy, usable, statusActive, act, open }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-0.5">
      {seat.status === 'invited' && (
        <InvitedActions {...{ seat, busy, usable, statusActive, act, open }} />
      )}
      {admin && <AdminActions seat={seat} open={open} />}
    </div>
  );
}
