// Section 7.3 #6. Public, token-based. Validates the token hash, expiry,
// and single-use constraint, then creates the auth user with
// app_metadata.account_type = 'admin' and inserts admin_members. Errors are
// generic and never reveal whether an email or token exists.
//
// Design gap (docs/decisions.md D5): no invite-acceptance page exists in
// the design bundle yet — this is the API contract Phase 3 builds against.
import { adminAcceptInviteInputSchema } from "../../../packages/shared/src/schemas.ts";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { serviceRoleClient } from "../_shared/supabase.ts";
import { hashToken } from "../_shared/tokens.ts";

const GENERIC_ERROR = "This invite link is invalid or has expired.";

export async function handler(req: Request): Promise<Response> {
  const cors = adminCorsHeaders(req);
  const preflight = handlePreflight(req, cors);
  if (preflight) return preflight;

  try {
    if (req.method !== "POST") {
      throw new HttpError(405, "method_not_allowed", "Use POST.");
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new HttpError(400, "invalid_body", "Request body must be JSON.");
    }
    const parsed = adminAcceptInviteInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.");
    }
    const { token, password } = parsed.data;

    const service = serviceRoleClient();
    const tokenHash = await hashToken(token);

    const { data: invite, error: fetchError } = await service
      .from("admin_invites")
      .select("*")
      .eq("token_hash", tokenHash)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!invite) throw new HttpError(400, "invalid_invite", GENERIC_ERROR);

    const { data: created, error: createError } = await service.auth.admin.createUser({
      email: invite.email,
      password,
      email_confirm: true,
      app_metadata: { account_type: "admin" },
    });
    if (createError || !created.user) {
      // Most likely cause: an auth user with this email already exists.
      // Still generic — never confirm which.
      throw new HttpError(400, "invalid_invite", GENERIC_ERROR);
    }

    const { error: memberError } = await service.from("admin_members").insert({
      user_id: created.user.id,
      full_name: invite.full_name,
      role: invite.role,
      status: "active",
      invited_by: invite.invited_by,
    });
    if (memberError) throw memberError;

    const { error: acceptError } = await service
      .from("admin_invites")
      .update({ accepted_at: new Date().toISOString() })
      .eq("id", invite.id);
    if (acceptError) throw acceptError;

    return jsonResponse({ ok: true }, 200, cors);
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
