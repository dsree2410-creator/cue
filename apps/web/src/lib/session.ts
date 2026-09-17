import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// A server-signed session cookie, standing in for the httpOnly JWT cookies
// @supabase/ssr's createServerClient would manage against a real project
// (W1: no real credentials exist in this phase, so that package would sit
// unused — adding it now would be a dependency with no real behavior to
// exercise). This still does the same job the real thing will: the
// identity comes from a cookie the SERVER verifies on every request, never
// from anything the client asserts — so Task 40's authorization gate reads
// this, not client state.
//
// SESSION_SECRET is a local HMAC signing key, not a production credential —
// there is nothing to protect yet (W1). Set it in a real deployment; the
// fallback only ever runs against the mock adapter.
const SESSION_SECRET = process.env.SESSION_SECRET ?? "dev-only-insecure-secret-see-docs-decisions-md-w1";
const SESSION_COOKIE = "cue_admin_session";
const PERSISTENT_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // W14: "keep me signed in"

function sign(userId: string): string {
  return createHmac("sha256", SESSION_SECRET).update(userId).digest("base64url");
}

function verify(userId: string, signature: string): boolean {
  const expected = sign(userId);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Called after a successful signInWithPassword/acceptInvite/reset — never
 * before the mock (eventually: Supabase Auth) has actually verified the
 * password or token itself. `persistent` is W14's "keep me signed in":
 * true survives a browser restart, false clears when the browser closes. */
export async function createSessionCookie(userId: string, persistent: boolean): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, `${userId}.${sign(userId)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(persistent ? { maxAge: PERSISTENT_MAX_AGE_SECONDS } : {}),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** The verified userId for this request, or null if there's no cookie or
 * its signature doesn't match (tampered or signed with a since-rotated
 * secret). Never trusts the cookie's claimed userId without re-checking
 * the signature — see verify(). */
export async function getSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const dotIndex = raw.lastIndexOf(".");
  if (dotIndex <= 0) return null;
  const userId = raw.slice(0, dotIndex);
  const signature = raw.slice(dotIndex + 1);
  return verify(userId, signature) ? userId : null;
}
