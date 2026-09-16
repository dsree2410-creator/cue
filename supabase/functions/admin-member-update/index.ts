// Section 7.3 #7. The DB half (authorization, self/last-super-admin
// guards, the state change, the audit row) lives in the
// admin_member_update RPC — called here with the caller's own JWT so
// auth.uid() is the acting admin. This wrapper adds the one thing SQL
// cannot do: revoking the target's sessions via the Auth Admin API when
// they are suspended.
import { z } from "zod";
import { adminRoleSchema } from "../../../packages/shared/src/schemas.ts";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { requireUser, serviceRoleClient } from "../_shared/supabase.ts";

const bodySchema = z.object({
  targetUserId: z.string().uuid(),
  action: z.enum(["suspend", "restore", "change_role"]),
  newRole: adminRoleSchema.optional(),
});

export async function handler(req: Request): Promise<Response> {
  const cors = adminCorsHeaders(req);
  const preflight = handlePreflight(req, cors);
  if (preflight) return preflight;

  try {
    if (req.method !== "POST") {
      throw new HttpError(405, "method_not_allowed", "Use POST.");
    }

    const { client } = await requireUser(req);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new HttpError(400, "invalid_body", "Request body must be JSON.");
    }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.");
    }
    const { targetUserId, action, newRole } = parsed.data;

    const { data, error } = await client.rpc("admin_member_update", {
      p_target_user_id: targetUserId,
      p_action: action,
      p_new_role: newRole ?? null,
    });
    if (error) throw error;

    if (action === "suspend") {
      // NOT VERIFIED in this sandbox — no live GoTrue instance to test
      // against (see docs/phase-1-report.md). Never let a failure here mask
      // the suspension that already succeeded in the database.
      try {
        const service = serviceRoleClient();
        // deno-lint-ignore no-explicit-any
        await (service.auth.admin as any).signOut(targetUserId, "global");
      } catch (sessionError) {
        console.error("failed to revoke sessions after suspension", sessionError);
      }
    }

    return jsonResponse({ member: data }, 200, cors);
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
