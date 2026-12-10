import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signUpSchema, validateField } from '@/lib/validations';
import { trackAppEvent } from '@/lib/tracking';
import { panelPath, requestInstitutionAccess } from './selfServe';
import {
  COMMON_PASSWORD_MESSAGE,
  WEAK_PASSWORD_MESSAGE,
  isCommonPassword,
  isWeakPasswordError,
} from './passwordStrength';

function passwordProblem(password, confirmation) {
  const validation = validateField(signUpSchema.shape.password, password);
  if (!validation.valid) return validation.error;
  if (password.length > 128) return 'Use a password with at most 128 characters.';
  if (isCommonPassword(password)) return COMMON_PASSWORD_MESSAGE;
  if (password !== confirmation) return 'Passwords do not match.';
  return '';
}

function focusPassword(form) {
  form.querySelector('#password')?.focus();
}

// Form state for "Request institution access": validates the password for new applicants, keeps
// one request key across retries, and opens the panel or shows the next step.
export function useInstitutionRequest(user) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [error, setError] = useState('');
  // Password problems show under the password fields, not at the bottom of the form.
  const [passwordError, setPasswordError] = useState('');
  const requestKey = useRef(crypto.randomUUID());

  const run = async (fields, password) => {
    setBusy(true);
    setError('');
    setPasswordError('');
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
      if (isWeakPasswordError(e)) setPasswordError(WEAK_PASSWORD_MESSAGE);
      else setError(e.message);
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
    setError('');
    setPasswordError(problem);
    if (problem) return focusPassword(e.currentTarget);
    return run(fields, password);
  };

  return {
    busy,
    outcome,
    error,
    passwordError,
    clearPasswordError: () => setPasswordError(''),
    submit,
  };
}
