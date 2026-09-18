import "server-only";
import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The one Supabase project this app talks to — set once, never scattered
 * across call sites (Phase 4, A3). Both are safe to read from a public env
 * var: SUPABASE_ANON_KEY is subject to RLS, same as docs/environment.md
 * already documents for the mobile app. Never the service-role key here —
 * that only ever lives in Edge Function secrets (Section 7.2). */
function env(name: string): string {
  const v = process.env[name];
  if (!v) {
    throw new Error(
      `Missing required environment variable: ${name}. See .env.example and docs/local-setup.md.`,
    );
  }
  return v;
}

/** A fixed, explicit cookie name (rather than @supabase/ssr's default,
 * which derives a name from the project URL) so middleware.ts's fast,
 * non-authoritative bounce (Task 40/47) can check for its presence without
 * having to know or parse the project ref. @supabase/ssr splits a large
 * session across multiple cookies named "<base>.0", "<base>.1", ... when it
 * doesn't fit in one — middleware checks the prefix, not an exact name. */
export const SUPABASE_AUTH_COOKIE_BASE = "sb-cue-admin-auth";

/** Real Supabase Auth's own session cookie IS the session (Phase 4, A3) —
 * there is no longer a separate hand-rolled cookie to verify and no
 * separate "restoreSession(userId)" round-trip to make one meaningful
 * (that method existed only to bridge Phase 3's mock, whose custom cookie
 * carried nothing but a signed userId — see git history on src/lib/session.ts
 * for what this replaced). Every Server Component, Server Action, and
 * Route Handler that needs to read or act as the current admin calls this
 * to get a client scoped to THIS request's own cookies — never a
 * module-level singleton, so one user's session can never leak into
 * another concurrent request (Phase 4 A3's per-request-isolation
 * requirement).
 *
 * `persistent` implements W14 ("keep me signed in"): true (default) lets
 * Supabase's own session/refresh-token cookies persist across browser
 * restarts (their normal behavior); false strips maxAge/expires from every
 * cookie this client sets, making them session-only — cleared the moment
 * the browser itself closes, never by anything this app does explicitly. */
export async function createSupabaseServerClient(opts: { persistent?: boolean } = {}): Promise<SupabaseClient> {
  const persistent = opts.persistent ?? true;
  const cookieStore = await cookies();

  return createServerClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    cookieOptions: { name: SUPABASE_AUTH_COOKIE_BASE },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          const finalOptions: CookieOptions = persistent
            ? options
            : { ...options, maxAge: undefined, expires: undefined };
          try {
            cookieStore.set(name, value, finalOptions);
          } catch {
            // A Server Component (not a Server Action/Route Handler) cannot
            // write cookies — this is expected on a plain page render that
            // merely reads the session, and Supabase's own middleware
            // refresh is what would keep a near-expiry token alive in that
            // case. Never let a read-only render crash over it.
          }
        }
      },
    },
  });
}
