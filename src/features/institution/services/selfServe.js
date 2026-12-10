import { supabase } from '@/lib/supabase';
import { institutionRequest, submitInstitutionApplication } from './institutions';

const PANEL_PATH = '/institution';

export function claimOutcome(claim) {
  if (claim?.claimed) return { state: 'ready', institutionId: claim.institution_id };
  if (claim?.reason === 'unverified') return { state: 'verify' };
  return { state: 'review' };
}

// Supabase answers an existing email with a user that has no identities.
function isExistingAccount(user) {
  return Boolean(user) && (user.identities || []).length === 0;
}

async function createAccount(fields, password) {
  const { data, error } = await supabase.auth.signUp({
    email: fields.email,
    password,
    options: {
      emailRedirectTo: `${window.location.origin}${PANEL_PATH}`,
      data: { full_name: fields.contact_name },
    },
  });
  if (error) {
    const failure = new Error(error.message || 'We could not create your account. Try again.');
    failure.code = error.code;
    throw failure;
  }
  if (isExistingAccount(data.user)) return { state: 'existing' };
  if (data.session) return claimOutcome(await institutionRequest('claim_request'));
  return { state: 'verify' };
}

// Saves the request, then makes sure the applicant has an account. Returns what the page shows:
// ready (panel exists), verify (confirm the email first), existing (sign in) or review.
export async function requestInstitutionAccess({ fields, password, signedIn, requestKey }) {
  const result = await submitInstitutionApplication({ ...fields, request_key: requestKey });
  return signedIn ? claimOutcome(result) : createAccount(fields, password);
}

export const panelPath = (institutionId) =>
  institutionId ? `${PANEL_PATH}?institution=${encodeURIComponent(institutionId)}` : PANEL_PATH;
