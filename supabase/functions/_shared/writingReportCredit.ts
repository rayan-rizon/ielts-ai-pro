/** Translation reservations share the Writing credit balance. */
export const CREDIT_ENDPOINT = 'generateDetailedFeedback';

export type Credits = {
  available?: (profileId: string) => Promise<number | undefined>;
  /** The atomic quota reservation used for marking. */
  reserve: (
    authId: string,
    key: string,
    metadata: Record<string, unknown>
  ) => Promise<{ allowed: boolean; reservationId?: string; alreadyReserved?: boolean }>;
  finalize: (
    reservationId: string,
    succeeded: boolean,
    metadata: Record<string, unknown>
  ) => Promise<unknown>;
};

export const REPORT_TRANSLATION_CREDITS = 0.15;

export class CreditError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    public creditBalance?: number
  ) {
    super(message);
  }
}

export async function alreadyPaid({
  db,
  profileId,
  key,
  endpoint = CREDIT_ENDPOINT,
}: Pick<Charge, 'db' | 'profileId' | 'key' | 'endpoint'>) {
  const { data, error } = await db
    .from('ai_api_usage')
    .select('request_metadata')
    .eq('user_id', profileId)
    .eq('endpoint', endpoint)
    .eq('request_metadata->>idempotencyKey', key)
    .maybeSingle();
  if (error) throw new Error('Could not check the writing allowance');
  return data?.request_metadata?.reservationStatus === 'completed';
}

type Charge = {
  db: any;
  credits: Credits;
  authId: string;
  profileId: string;
  key: string;
  agreed: boolean;
  included: boolean;
  endpoint?: string;
  skill?: 'Speaking' | 'Writing';
  metadata: Record<string, unknown>;
};

async function reserved({ credits, authId, key, metadata, skill = 'Writing' }: Charge) {
  const reservation = await credits.reserve(authId, key, metadata);
  if (!reservation.allowed || !reservation.reservationId)
    throw new CreditError(
      429,
      `You need 0.15 ${skill} credits to translate this report.`,
      'no_credit'
    );
  if (reservation.alreadyReserved)
    throw new CreditError(409, 'This translation is already being prepared.', 'rate_limited');
  return reservation.reservationId;
}

async function confirmCredit(charge: Charge) {
  if (!charge.included && !charge.agreed)
    throw new CreditError(
      402,
      `Translating this report uses 0.15 ${charge.skill ?? 'Writing'} credits.`,
      'credit_required',
      await charge.credits.available?.(charge.profileId)
    );
}

/** Runs `work`, charging for it unless this learner has already paid. */
export async function withCredit<T>(charge: Charge, work: () => Promise<T>): Promise<T> {
  if (await alreadyPaid(charge)) return work();
  await confirmCredit(charge);
  const reservationId = await reserved(charge);
  let result: T;
  try {
    result = await work();
  } catch (error) {
    await charge.credits.finalize(reservationId, false, charge.metadata);
    throw error;
  }
  const settled = await charge.credits.finalize(reservationId, true, charge.metadata);
  if (settled === false) throw new Error('Could not settle the translation credit');
  return result;
}
