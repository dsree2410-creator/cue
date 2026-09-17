/** A bare authenticated identity — deliberately carries no role. Mirrors
 * Supabase Auth itself, which knows nothing about admin_members; whether
 * this identity is an active admin, a suspended one, or an app user is a
 * separate question (AdminApi.adminMe() — the mock's stand-in for the
 * admin_me() RPC this phase needs to add for real, see docs/decisions.md's
 * Phase 3 section). Session cookie persistence (W14) is a Next.js route-
 * handler/server-action concern (Task 39), not this interface's. */
export interface AuthIdentity {
  userId: string;
  email: string;
}

export interface AuthApi {
  signInWithPassword(email: string, password: string): Promise<AuthIdentity>;
  signOut(): Promise<void>;
  /** Null when nobody is signed in. */
  getUser(): Promise<AuthIdentity | null>;
  /** Always resolves, whether or not the email belongs to an account — the
   * safe confirmation ("Reset link sent. Check your inbox.") never reveals
   * which (Section 7.1). */
  resetPasswordForEmail(email: string): Promise<void>;
  updatePasswordWithRecoveryToken(recoveryToken: string, newPassword: string): Promise<void>;
  acceptInvite(token: string, password: string): Promise<void>;
  /** Re-establishes the session for a userId this request's own
   * server-verified session cookie named (src/lib/session.ts) — analogous
   * to what a real @supabase/ssr server client does when it verifies a
   * request's JWT and returns the identity it names. Never a password
   * bypass: the caller only ever passes a userId that cookie's own HMAC
   * signature already proved came from a prior real signInWithPassword /
   * acceptInvite / updatePasswordWithRecoveryToken call. Null if that
   * userId no longer names a real account. */
  restoreSession(userId: string): Promise<AuthIdentity | null>;
}
