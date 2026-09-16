import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./errors.ts";

export interface CallingAdmin {
  userId: string;
  role: "admin" | "super_admin";
}

// admin_invites has no corresponding SECURITY DEFINER RPC (token generation
// lives here in Deno, not SQL — see docs/decisions.md D5), so admin-invite
// and admin-accept-invite need their own authorization check. This relies
// on the same RLS policy every other admin table uses
// (`using (private.is_active_admin())`): a suspended admin's own row is
// invisible even to themselves, so "no row comes back" and "not an active
// admin" are the same condition — there is nothing to special-case.
export async function requireCallingAdmin(
  userClient: SupabaseClient,
  userId: string,
  minRole: "admin" | "super_admin" = "admin",
): Promise<CallingAdmin> {
  const { data, error } = await userClient
    .from("admin_members")
    .select("role, status")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new HttpError(500, "internal_error", "Could not verify admin status.");
  }
  if (!data || data.status !== "active") {
    throw new HttpError(403, "forbidden", "An active admin session is required.");
  }
  if (minRole === "super_admin" && data.role !== "super_admin") {
    throw new HttpError(403, "forbidden", "A super admin session is required.");
  }
  return { userId, role: data.role as "admin" | "super_admin" };
}
