// Mirrors Phase 1's Supabase Auth surface exactly (docs/phase-1-report.md
// "What Phase 2 Needs"). Test fake in src/test/fakes/authService.ts;
// Phase 4 replaces this with a real @supabase/supabase-js-backed
// implementation behind the same interface.

export type AuthErrorCode = "invalid_credentials" | "code_invalid_or_expired" | "rate_limited" | "weak_password" | "network" | "unknown";

export class AuthError extends Error {
  constructor(
    public code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export interface Session {
  userId: string;
  email: string;
  fullName: string;
  accessToken: string;
  /** Phase 4 (B1): a real Supabase access token expires in about an hour.
   * Persisted alongside it (SecureSessionStorage, unchanged) so the app
   * can silently re-establish a live session on a cold launch via
   * AuthService.restoreSession() without asking the user to sign in
   * again — Supabase's own client validates/refreshes it as needed.
   * Empty string for the mock, which has no real token lifecycle. */
  refreshToken: string;
  /** Whether this session was persisted to secure storage (M15) or is
   * memory-only and will not survive a process restart. */
  keepSignedIn: boolean;
}

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
}

export interface SignInInput {
  email: string;
  password: string;
  keepSignedIn: boolean;
}

export interface UpdatePasswordInput {
  newPassword: string;
  /** Required when changing password from a signed-in session (Profile/
   * Settings); absent when completing a forgot-password reset, where the
   * verified 6-digit code is the proof of identity instead. */
  currentPassword?: string;
}

/**
 * Final submission: with email confirmation on (Supabase "Confirm email"),
 * a new account isn't signed in until the 6-digit code emailed to it is
 * entered — that proves the address exists and belongs to the user.
 * With it off, sign-up signs in at once, as before.
 */
export type SignUpResult =
  | { kind: "signedIn"; session: Session }
  | { kind: "confirmEmail"; email: string }
  /** The email already has a Cue account: no code is sent, so send the user to Sign in. */
  | { kind: "alreadyRegistered"; email: string };

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  /** The code from the sign-up email; signs the new account in. */
  verifySignupCode(email: string, code: string): Promise<Session>;
  /** Sends the sign-up code again. */
  resendSignupCode(email: string): Promise<void>;
  signIn(input: SignInInput): Promise<Session>;
  signOut(): Promise<void>;
  sendRecoveryCode(email: string): Promise<void>;
  verifyRecoveryCode(email: string, code: string): Promise<void>;
  updatePassword(input: UpdatePasswordInput): Promise<void>;
  /** "Other devices were signed out" (handoff copy) after a reset/change. */
  signOutOtherSessions(): Promise<void>;
  getSession(): Promise<Session | null>;
  onAuthStateChange(callback: (session: Session | null) => void): () => void;
  /** Phase 4 (B1): re-establishes a live backend session from one
   * SecureSessionStorage handed back at launch (app/index.tsx, the one
   * place that reads persisted sessions before any screen renders) —
   * every other backend service call assumes a live session already
   * exists. The mock has nothing to restore (its "session" is just the
   * in-memory currentSession field this sets directly); the real
   * implementation calls the Supabase client's own session-hydration API,
   * which validates/refreshes the token as needed. */
  restoreSession(session: Session): Promise<void>;
}
