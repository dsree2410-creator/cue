// Password requirement rows shown on signup and reset/change-password
// (handoff §4.1 screens 2 and 6). The source design only lists "At least 8
// characters" and "Contains a number"; M16 (confirmed, docs/decisions.md)
// adds "Contains a letter" in the same visual style so the checklist a user
// sees matches Phase 1's D13 policy (a letter AND a digit are both
// required), rather than only checking a digit while the server also
// silently requires a letter.

export interface PasswordRule {
  key: "length" | "number" | "lowercase" | "uppercase" | "match";
  text: string;
  test: (password: string, confirm?: string) => boolean;
}

export const passwordRules = {
  length: { key: "length", text: "At least 8 characters", test: (pw: string) => pw.length >= 8 } as PasswordRule,
  number: { key: "number", text: "Contains a number", test: (pw: string) => /\d/.test(pw) } as PasswordRule,
  lowercase: { key: "lowercase", text: "Contains a lowercase letter", test: (pw: string) => /[a-z]/.test(pw) } as PasswordRule,
  uppercase: { key: "uppercase", text: "Contains a capital letter", test: (pw: string) => /[A-Z]/.test(pw) } as PasswordRule,
  match: {
    key: "match",
    text: "Both passwords match",
    test: (pw: string, confirm?: string) => pw.length > 0 && pw === confirm,
  } as PasswordRule,
};

// 2026-11-26: the live Supabase policy is "lowercase, uppercase letters and
// digits" (owner's choice), so the single "Contains a letter" row became a
// lowercase row and a capital-letter row. A checklist that went all green
// for "walking22" while the server refused it was the bug this fixes.
// Signup (screen 2): length, number, lowercase, capital.
export const signupPasswordRules: PasswordRule[] = [passwordRules.length, passwordRules.number, passwordRules.lowercase, passwordRules.uppercase];

// Reset / change password (screen 6): the same four, plus the
// confirm-password match check.
export const resetPasswordRules: PasswordRule[] = [passwordRules.length, passwordRules.number, passwordRules.lowercase, passwordRules.uppercase, passwordRules.match];
