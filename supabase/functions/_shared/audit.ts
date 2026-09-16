import type { SupabaseClient } from "@supabase/supabase-js";

// Used only by admin-invite, whose token generation/rotation logic lives in
// Deno rather than SQL (Section 7.3 #5). Every other audited action is
// logged inside its own SECURITY DEFINER RPC (see the migrations) so the
// write happens in the same transaction as the mutation it describes.
export async function writeAuditLog(
  serviceClient: SupabaseClient,
  entry: {
    actorUserId: string;
    action: "admin.invited" | "admin.invite_resent";
    targetType: string;
    targetId: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const { error } = await serviceClient.from("admin_audit_log").insert({
    actor_user_id: entry.actorUserId,
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId,
    metadata: entry.metadata ?? {},
  });
  if (error) {
    // Never block the response on an audit-log failure, but never stay
    // silent about it either.
    console.error("failed to write audit log entry", entry.action, error);
  }
}
