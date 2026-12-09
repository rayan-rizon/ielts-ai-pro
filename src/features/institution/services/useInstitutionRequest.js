import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signUpSchema, validateField } from '@/lib/validations';
import { trackAppEvent } from '@/lib/tracking';
import { panelPath, requestInstitutionAccess } from './selfServe';

function passwordProblem(password, confirmation) {
  const validation = validateField(signUpSchema.shape.password, password);
  if (!validation.valid) return validation.error;
  if (password.length > 128) return 'Use a password with at most 128 characters.';
  if (password !== confirmation) return 'Passwords do not match.';
  return '';
}

// Form state for "Request institution access": validates the password for new applicants, keeps
// one request key across retries, and opens the panel or shows the next step.
export function useInstitutionRequest(user) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [error, setError] = useState('');
  const requestKey = useRef(crypto.randomUUID());

  const run = async (fields, password) => {
    setBusy(true);
    setError('');
    try {
      const result = await requestInstitutionAccess({
        fields,
        password,
        signedIn: Boolean(user),
        requestKey: requestKey.current,
      });
      trackAppEvent('institution_application_submitted', { email: fields.email });
      if (result.state === 'ready') navigate(panelPath(result.institutionId));
      else setOutcome({ ...result, email: fields.email });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const { password = '', password_confirmation: confirmation = '', ...fields } = form;
    if (user?.email) fields.email = user.email;
    const problem = user ? '' : passwordProblem(password, confirmation);
    if (problem) return setError(problem);
    return run(fields, password);
  };

  return { busy, outcome, error, submit };
}
