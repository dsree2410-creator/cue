import "server-only";
import { redirect } from "next/navigation";
import { adminApi, authApi, type AdminSession } from "@/lib/api";
import { getSessionUserId } from "@/lib/session";

/** The server-side authorization gate every `/super-admin` portal page sits
 * behind (Task 40) — never client-only, never middleware-only (middleware.ts
 * only bounces the obvious "no cookie at all" case for a faster redirect;
 * the real decision, including whether the account is still an ACTIVE admin
 * and not e.g. suspended since the cookie was issued, always happens here).
 *
 * Redirects to login (clearing nothing itself — a tampered or stale cookie
 * simply fails restoreSession/adminMe and is treated the same as no cookie)
 * whenever the session doesn't resolve to an active admin, otherwise
 * returns that admin's identity for the layout and page to use. */
export async function requirePortalSession(): Promise<AdminSession> {
  const userId = await getSessionUserId();
  if (!userId) {
    redirect("/super-admin/login");
  }

  const identity = await authApi.restoreSession(userId);
  if (!identity) {
    redirect("/super-admin/login");
  }

  const admin = await adminApi.adminMe();
  if (!admin || admin.status !== "active") {
    redirect("/super-admin/login?error=inactive");
  }

  return admin;
}
