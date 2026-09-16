// Mirrors Phase 1's Supabase Auth surface exactly (docs/phase-1-report.md
// "What Phase 2 Needs"). Mock in Phase 2 (services/mock/authService.ts);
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

export interface AuthService {
  signUp(input: SignUpInput): Promise<Session>;
  signIn(input: SignInInput): Promise<Session>;
  signOut(): Promise<void>;
  sendRecoveryCode(email: string): Promise<void>;
  verifyRecoveryCode(email: string, code: string): Promise<void>;
  updatePassword(input: UpdatePasswordInput): Promise<void>;
  /** "Other devices were signed out" (handoff copy) after a reset/change. */
  signOutOtherSessions(): Promise<void>;
  getSession(): Promise<Session | null>;
  onAuthStateChange(callback: (session: Session | null) => void): () => void;
}
