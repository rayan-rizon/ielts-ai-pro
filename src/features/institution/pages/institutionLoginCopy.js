// Headings and helper text for the institution sign-in page. With an invitation, the page speaks
// to the invited person: new emails create a password and join, existing accounts sign in.
export function institutionLoginCopy({ recovery, mode, invite }) {
  const name = invite?.institution_name || 'your institution';
  if (recovery)
    return {
      heading: 'Set a new password',
      subtitle: 'Choose a password for your institution account.',
      submit: 'Save password',
    };
  if (mode === 'forgot')
    return {
      heading: 'Reset institution password',
      subtitle: 'Enter your invited email address to receive a reset link.',
      submit: 'Send reset link',
    };
  if (mode === 'setup')
    return {
      heading: invite ? `Join ${name}` : 'Set up your invited account',
      subtitle: `Create a password for this email. You go straight into ${name} after this step.`,
      submit: 'Create account and join',
    };
  if (invite)
    return {
      heading: `Sign in to join ${name}`,
      subtitle:
        'This email already has an IELTS AI Pro account. Sign in with its password, or get a one-time sign-in link by email if you usually use Google.',
      submit: 'Sign in and join',
    };
  return {
    heading: 'Institution sign in',
    subtitle: 'For approved institutions. Use the email address on your admin invitation.',
    submit: 'Sign in',
  };
}
