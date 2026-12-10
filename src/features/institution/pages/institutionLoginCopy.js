// Headings and helper text for the institution sign-in page. With an invitation, the page speaks
// to the invited person: new emails create a password and join, existing accounts sign in.
const FIXED = {
  recovery: {
    heading: 'Set a new password',
    subtitle: 'Choose a password for your institution account.',
    submit: 'Save password',
  },
  forgot: {
    heading: 'Reset institution password',
    subtitle: 'Enter your invited email address to receive a reset link.',
    submit: 'Send reset link',
  },
  link: {
    heading: 'Get a sign-in link',
    subtitle:
      'We email you a link that signs you in, no password needed. Handy if you usually use Google.',
    submit: 'Email me a sign-in link',
  },
  signin: {
    heading: 'Sign in to your institution',
    subtitle: 'Seats, students and invoices for your coaching centre.',
    submit: 'Sign in',
  },
};

function inviteCopy(mode, name) {
  if (mode === 'setup')
    return {
      heading: `Join ${name}`,
      subtitle: `Create a password for this email. You go straight into ${name} after this step.`,
      submit: 'Create account and join',
    };
  return {
    heading: `Sign in to join ${name}`,
    subtitle:
      'This email already has an IELTS AI Pro account. Sign in with its password, or get a one-time sign-in link by email if you usually use Google.',
    submit: 'Sign in and join',
  };
}

export function institutionLoginCopy({ recovery, mode, invite }) {
  if (recovery) return FIXED.recovery;
  if (mode === 'forgot' || mode === 'link') return FIXED[mode];
  if (invite) return inviteCopy(mode, invite.institution_name || 'your institution');
  if (mode === 'setup')
    return { ...inviteCopy('setup', 'your institution'), heading: 'Set up your invited account' };
  return FIXED.signin;
}
