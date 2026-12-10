// Password rules for the request form. The live checklist and the submit check share them, so
// the list never turns all-green for a password the server will refuse.
const COMMON_PARTS = [
  'password',
  'passw0rd',
  'qwerty',
  'letmein',
  'welcome',
  'iloveyou',
  'admin',
  'ielts',
  'abc123',
  '123456',
  '111111',
  '000000',
];

export function isCommonPassword(value) {
  const lower = value.toLowerCase();
  return COMMON_PARTS.some((part) => lower.includes(part));
}

export const PASSWORD_CHECKS = [
  ['8+ chars', (v) => v.length >= 8],
  ['Uppercase', (v) => /[A-Z]/.test(v)],
  ['Lowercase', (v) => /[a-z]/.test(v)],
  ['Number', (v) => /\d/.test(v)],
  ['Hard to guess', (v) => !isCommonPassword(v)],
];

export const WEAK_PASSWORD_MESSAGE =
  'This password appears in lists of leaked passwords, so it is easy to guess. Choose a different one, such as three unrelated words with a number.';

export const COMMON_PASSWORD_MESSAGE =
  'Avoid common words like "password" or "qwerty" and runs like "123456". Three unrelated words with a number work well.';

// Supabase answers a leaked or weak password with a "weak_password" error.
export function isWeakPasswordError(error) {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return /weak_password|weak and easy to guess|pwned|known to be weak/.test(text);
}
