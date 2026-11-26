// Section 7.3 #5. Create / resend / revoke an admin invite (D5). Token
// generation and hashing happen here (not in SQL) because that's simplest
// with Deno's Web Crypto; the DB only ever stores the SHA-256 hash.
import { z } from "zod";
import { adminInviteInputSchema } from "../../../packages/shared/src/schemas.ts";
import { requireCallingAdmin } from "../_shared/admin_guard.ts";
import { writeAuditLog } from "../_shared/audit.ts";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { inviteEmailHtml, sendEmail } from "../_shared/email.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { serviceRoleClient, requireUser, userClient } from "../_shared/supabase.ts";
import { generateInviteToken, hashToken } from "../_shared/tokens.ts";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const createBodySchema = z.object({ action: z.literal("create") }).merge(adminInviteInputSchema);
const resendBodySchema = z.object({ action: z.literal("resend"), inviteId: z.string().uuid() });
const revokeBodySchema = z.object({ action: z.literal("revoke"), inviteId: z.string().uuid() });

function acceptUrlFor(token: string): string {
  const base = Deno.env.get("ADMIN_PORTAL_URL") ?? "https://admin.cue.app";
  return `${base}/accept-invite?token=${token}`;
}

export async function handler(req: Request): Promise<Response> {
  const cors = adminCorsHeaders(req);
  const preflight = handlePreflight(req, cors);
  if (preflight) return preflight;

  try {
    if (req.method !== "POST") {
      throw new HttpError(405, "method_not_allowed", "Use POST.");
    }

    const { userId } = await requireUser(req);
    await requireCallingAdmin(userClient(req.headers.get("Authorization")!), userId, "super_admin");
    const service = serviceRoleClient();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new HttpError(400, "invalid_body", "Request body must be JSON.");
    }

    const action = (body as { action?: string } | null)?.action;

    if (action === "create") {
      const parsed = createBodySchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.");
      }
      const input = parsed.data;

      // D5: reject an invite for an email that already belongs to an app
      // user. The GoTrue admin API has no direct getUserByEmail, so this
      // paginates — acceptable at Phase 1 scale; revisit if the user base
      // grows large enough to make this slow.
      const { data: usersPage, error: listError } = await service.auth.admin.listUsers({ perPage: 1000 });
      if (listError) throw listError;
      const existing = usersPage.users.find((u) => u.email?.toLowerCase() === input.email);
      if (existing && existing.app_metadata?.account_type !== "admin") {
        throw new HttpError(409, "email_in_use", "This email already belongs to a Cue app account.");
      }

      const token = generateInviteToken();
      const tokenHash = await hashToken(token);
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

      const { data: invite, error } = await service
        .from("admin_invites")
        .insert({
          email: input.email,
          full_name: input.fullName,
          role: input.role,
          token_hash: tokenHash,
          expires_at: expiresAt,
          invited_by: userId,
          last_sent_at: input.sendInviteNow ? new Date().toISOString() : null,
        })
        .select()
        .single();
      if (error) {
        if (error.code === "23505") {
          throw new HttpError(409, "invite_already_open", "There is already an open invite for this email.");
        }
        throw error;
      }

      await writeAuditLog(service, {
        actorUserId: userId,
        action: "admin.invited",
        targetType: "admin_invite",
        targetId: invite.id,
        metadata: { email: input.email, role: input.role },
      });

      if (input.sendInviteNow) {
        await sendEmail({
          to: input.email,
          subject: "You're invited to the Cue admin portal",
          html: inviteEmailHtml({ fullName: input.fullName, acceptUrl: acceptUrlFor(token), expiresAt }),
        });
      }

      return jsonResponse({ invite: { ...invite, token_hash: undefined } }, 201, cors);
    }

    if (action === "resend") {
      const parsed = resendBodySchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, "invalid_input", "inviteId is required.");

      const { data: invite, error: fetchError } = await service
        .from("admin_invites")
        .select("*")
        .eq("id", parsed.data.inviteId)
        .is("accepted_at", null)
        .is("revoked_at", null)
        .maybeSingle();
      if (fetchError) throw fetchError;
      if (!invite) throw new HttpError(404, "not_found", "No open invite found with that id.");

      const token = generateInviteToken();
      const tokenHash = await hashToken(token);
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

      const { error: updateError } = await service
        .from("admin_invites")
        .update({ token_hash: tokenHash, expires_at: expiresAt, last_sent_at: new Date().toISOString() })
        .eq("id", invite.id);
      if (updateError) throw updateError;

      await writeAuditLog(service, {
        actorUserId: userId,
        action: "admin.invite_resent",
        targetType: "admin_invite",
        targetId: invite.id,
        metadata: { email: invite.email },
      });

      await sendEmail({
        to: invite.email,
        subject: "Your Cue admin portal invite",
        html: inviteEmailHtml({ fullName: invite.full_name, acceptUrl: acceptUrlFor(token), expiresAt }),
      });

      return jsonResponse({ ok: true }, 200, cors);
    }

    if (action === "revoke") {
      const parsed = revokeBodySchema.safeParse(body);
      if (!parsed.success) throw new HttpError(400, "invalid_input", "inviteId is required.");

      const { error } = await service
        .from("admin_invites")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", parsed.data.inviteId)
        .is("accepted_at", null);
      if (error) throw error;

      return jsonResponse({ ok: true }, 200, cors);
    }

    throw new HttpError(400, "invalid_input", "action must be 'create', 'resend', or 'revoke'.");
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
