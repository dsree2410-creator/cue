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
  /** `persistent` (W14, "keep me signed in") decides whether the SESSION
   * ITSELF should survive a browser restart, not just whether a cookie is
   * written afterward — a real backend's session cookies are set as a side
   * effect of this call, so the choice has to be made before/during it
   * (see SupabaseAdminBackend). Defaults to true; the mock ignores it
   * entirely (Phase 3's design put persistence in the Server Action's own
   * cookie write, after this call returned, which is no longer where a
   * real session's cookies get set). */
  signInWithPassword(email: string, password: string, persistent?: boolean): Promise<AuthIdentity>;
  signOut(): Promise<void>;
  /** Null when nobody is signed in. */
  getUser(): Promise<AuthIdentity | null>;
  /** Always resolves, whether or not the email belongs to an account — the
   * safe confirmation ("Reset link sent. Check your inbox.") never reveals
   * which (Section 7.1). */
  resetPasswordForEmail(email: string): Promise<void>;
  updatePasswordWithRecoveryToken(recoveryToken: string, newPassword: string): Promise<void>;
  /** The 6-digit code from the reset email (2026-11-26): a correct,
   * unexpired code signs this request in with a recovery session, after
   * which updatePasswordWithRecoveryToken sets the new password. Throws
   * ApiError(400, "invalid_code") otherwise. */
  verifyRecoveryCode(email: string, code: string): Promise<void>;
  acceptInvite(token: string, password: string): Promise<void>;
  /** Phase 3's mock ran this on a userId its own hand-rolled, HMAC-signed
   * cookie (src/lib/session.ts, removed in Phase 4) proved came from a
   * prior real signInWithPassword/acceptInvite/updatePasswordWithRecoveryToken
   * call — a stand-in for what a real @supabase/ssr server client does
   * automatically by verifying the request's own JWT cookie. The real
   * backend (SupabaseAdminBackend) no longer needs that bridge — its
   * session cookie IS the session — so this implements it defensively
   * instead: confirms the current request's own session really does
   * belong to the given userId. Null if it doesn't, or nobody's signed in. */
  restoreSession(userId: string): Promise<AuthIdentity | null>;
}
