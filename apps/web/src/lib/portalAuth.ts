import "server-only";
import { redirect } from "next/navigation";
import { adminApi, authApi, type AdminSession } from "@/lib/api";

/** The server-side authorization gate every `/super-admin` portal page sits
 * behind (Task 40) — never client-only, never middleware-only (middleware.ts
 * only bounces the obvious "no session cookie at all" case for a faster
 * redirect; the real decision, including whether the account is still an
 * ACTIVE admin and not e.g. suspended since the session was issued, always
 * happens here).
 *
 * Phase 4 (A3): real Supabase's own session cookie IS the session —
 * authApi.getUser() reads and verifies it directly. There is no longer a
 * separate custom cookie to decode a userId out of first (Phase 3's mock
 * era design, removed along with src/lib/session.ts): a tampered or
 * expired Supabase session simply makes getUser() return null, which is
 * handled identically to no session at all.
 *
 * Redirects to login whenever the session doesn't resolve to an active
 * admin, otherwise returns that admin's identity for the layout and page
 * to use. */
export async function requirePortalSession(): Promise<AdminSession> {
  const identity = await authApi.getUser();
  if (!identity) {
    redirect("/super-admin/login");
  }

  const admin = await adminApi.adminMe();
  if (!admin || admin.status !== "active") {
    redirect("/super-admin/login?error=inactive");
  }

  return admin;
}
