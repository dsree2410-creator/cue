// The prototype's own email check (Cue Prototype.dc.html: `emailOk`),
// reused everywhere a screen needs "looks like an email" — deliberately
// loose, since the real check is whether the account exists server-side.
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}
