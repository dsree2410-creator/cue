import { AuthError as SupabaseAuthErrorClass } from "@supabase/supabase-js";
import { mapAuthError } from "./errors.ts";

function supabaseError(code: string, status = 400): SupabaseAuthErrorClass {
  const err = new SupabaseAuthErrorClass("some GoTrue message", status, code);
  return err;
}

describe("mapAuthError (Phase 4, B1) — never verified against real GoTrue, mapped from its documented error codes", () => {
  it("maps invalid_credentials / user_not_found to invalid_credentials, without leaking GoTrue's own message", () => {
    expect(mapAuthError(supabaseError("invalid_credentials"))).toMatchObject({ code: "invalid_credentials", message: "That email and password don't match." });
    expect(mapAuthError(supabaseError("user_not_found"))).toMatchObject({ code: "invalid_credentials" });
  });

  it("maps otp_expired to code_invalid_or_expired", () => {
    expect(mapAuthError(supabaseError("otp_expired"))).toMatchObject({ code: "code_invalid_or_expired" });
  });

  it("maps rate-limit codes and a bare 429 status to rate_limited", () => {
    expect(mapAuthError(supabaseError("over_email_send_rate_limit"))).toMatchObject({ code: "rate_limited" });
    expect(mapAuthError(supabaseError("some_other_code", 429))).toMatchObject({ code: "rate_limited" });
  });

  it("maps weak_password to weak_password", () => {
    expect(mapAuthError(supabaseError("weak_password"))).toMatchObject({ code: "weak_password" });
  });

  it("maps email_exists / user_already_exists to invalid_credentials with the 'already exists' copy", () => {
    expect(mapAuthError(supabaseError("email_exists"))).toMatchObject({ code: "invalid_credentials", message: "An account with this email already exists." });
  });

  it("maps a network-shaped error to network", () => {
    expect(mapAuthError(new TypeError("Network request failed"))).toMatchObject({ code: "network" });
    expect(mapAuthError(new Error("fetch failed"))).toMatchObject({ code: "network" });
  });

  it("falls back to unknown for anything unrecognized, without leaking the raw message", () => {
    const result = mapAuthError(new Error("some raw internal detail"));
    expect(result.code).toBe("unknown");
    expect(result.message).not.toContain("some raw internal detail");
  });
});
