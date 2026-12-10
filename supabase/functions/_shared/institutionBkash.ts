// bKash payments for taka (BDT) institutions. The owner submits the transaction ID of a
// Send Money payment; an admin checks the bKash statement and confirms or rejects it.
type BkashOp = 'submit' | 'list' | 'confirm' | 'reject';

export const BKASH_ACTIONS: Record<string, BkashOp> = {
  bkash_submit: 'submit',
  bkash_queue: 'list',
  bkash_confirm: 'confirm',
  bkash_reject: 'reject',
};

interface BkashCall {
  db: any;
  actor: string;
  op: BkashOp;
  data: Record<string, unknown>;
}

const text = (value: unknown, max: number) => String(value ?? '').slice(0, max);

export async function bkashRequest({ db, actor, op, data }: BkashCall) {
  const { data: result, error } = await db.rpc('institution_manual_payment', {
    p_actor: actor,
    p_action: op,
    p_data: {
      order_id: data.order_id ?? null,
      reference: text(data.reference, 40),
      sender: text(data.sender, 40),
      note: text(data.note, 500),
    },
  });
  if (error) throw error;
  return result;
}

// Which payment path an institution's currency takes. Stripe never charges taka orders.
export function paymentPathError(action: string, currency: string) {
  const taka = String(currency).toUpperCase() === 'BDT';
  if (action === 'checkout' && taka) return 'Taka orders are paid with bKash';
  if (action === 'bkash_order' && !taka) return 'bKash is only for orders in taka';
  return null;
}
