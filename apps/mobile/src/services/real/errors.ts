import { AuthError as SupabaseAuthErrorClass, AuthRetryableFetchError } from "@supabase/supabase-js";
import { AuthError } from "@/services/contracts/auth.ts";

/** Maps a real Supabase Auth error to this app's own AuthErrorCode
 * taxonomy (contracts/auth.ts), matching MockAuthService's existing error
 * shapes as closely as real GoTrue's documented error codes allow — never
 * exercised against a live GoTrue instance in this sandbox (docs/
 * phase-1-report.md's own "Not Tested" carries forward; see
 * docs/local-setup.md for what running this against real GoTrue would
 * verify). Never surfaces GoTrue's raw message text to the UI beyond what
 * the mapped AuthErrorCode's own copy already says (Section 1: "no raw
 * error text ever reaches a user"). */
export function mapAuthError(err: unknown): AuthError {
  if (err instanceof SupabaseAuthErrorClass) {
    const code = err.code ?? "";
    if (code === "invalid_credentials" || code === "user_not_found") {
      return new AuthError("invalid_credentials", "That email and password don't match.");
    }
    if (code === "otp_expired" || code === "otp_disabled") {
      return new AuthError("code_invalid_or_expired", "That code is incorrect or has expired.");
    }
    if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || err.status === 429) {
      return new AuthError("rate_limited", "Too many attempts. Wait a moment and try again.");
    }
    if (code === "weak_password") {
      return new AuthError("weak_password", "Choose a stronger password.");
    }
    if (code === "email_exists" || code === "user_already_exists") {
      return new AuthError("invalid_credentials", "An account with this email already exists.");
    }
  }
  // The server is down, paused or waking up (e.g. 521 while a paused
  // Supabase project restarts): say so, rather than "Something went wrong".
  const status = (err as { status?: unknown } | null)?.status;
  if (err instanceof AuthRetryableFetchError || (typeof status === "number" && status >= 500)) {
    return new AuthError("network", "Cue can't reach the server. Check your connection.");
  }
  if (err instanceof TypeError || (err instanceof Error && /network|fetch/i.test(err.message))) {
    return new AuthError("network", "Cue can't reach the server. Check your connection.");
  }
  return new AuthError("unknown", "Something went wrong. Try again.");
}
