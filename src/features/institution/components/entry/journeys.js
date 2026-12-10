// The setup steps the institution entry screens walk through. `request` is a centre creating its
// own account; `invite` is someone an admin or owner invited.
export function journeySteps(journey, { institutionName, email, kind, creating } = {}) {
  if (journey === 'invite') {
    const name = institutionName || 'your institution';
    return {
      title: 'Your invitation',
      steps: [
        [
          'Create a password or sign in',
          email ? `For ${email}.` : 'With the email you were invited on.',
        ],
        [`Join ${name}`, 'Happens on its own once you are signed in.'],
        kind === 'student'
          ? ['Start practising', 'Your institution access appears in your account.']
          : ['Open your panel', 'Seats, students and invoices in one place.'],
      ],
    };
  }
  return {
    title: 'Set up your institution',
    steps: [
      creating
        ? ['Create your account', 'Your centre, your work email and a password.']
        : ['Sign in or create your account', 'Your work email and a password, or an emailed link.'],
      ['Confirm your email', 'One link, and your panel opens.'],
      ['Open your panel', 'Buy seats, share a join link, invite students.'],
      ['Free pilot seats', 'We review new centres within 24 hours.'],
    ],
  };
}
