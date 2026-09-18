// Phase 4 (A2) backend gap: the other half of draft recovery.
// admin_release_discard_draft (20260101000013) frees a stranded
// version_code by deleting the draft outright; this Edge Function instead
// lets the admin who created a still-draft release retry the SAME upload
// (same object key, same version identity) after a failed/interrupted PUT,
// without burning the version_code at all. SQL cannot presign an R2 URL,
// which is why this needs an Edge Function rather than a plain RPC (see
// admin-release-create's own comment for the same reason).
import { z } from "zod";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { presignUpload } from "../_shared/r2.ts";
import { requireUser } from "../_shared/supabase.ts";

const bodySchema = z.object({
  releaseId: z.string().uuid(),
  apkSizeBytes: z
    .number()
    .int()
    .positive()
    .max(200 * 1024 * 1024, "APK files must be 200 MB or smaller."),
});

export async function handler(req: Request): Promise<Response> {
  const cors = adminCorsHeaders(req);
  const preflight = handlePreflight(req, cors);
  if (preflight) return preflight;

  try {
    if (req.method !== "POST") {
      throw new HttpError(405, "method_not_allowed", "Use POST.");
    }

    const { userId, client } = await requireUser(req);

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

    // RLS already lets any active admin read any release row (Section 6.2:
    // "releases (full rows): admin: read") — this only additionally
    // enforces the "one's own draft" rule the master prompt calls for,
    // which is stricter than plain read access.
    const { data: release, error: fetchError } = await client
      .from("releases")
      .select("id, apk_object_key, state, created_by")
      .eq("id", parsed.data.releaseId)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!release) throw new HttpError(404, "not_found", "Release not found.");
    if (release.state !== "draft") {
      throw new HttpError(409, "invalid_state", "This release is not a draft.");
    }
    if (!release.apk_object_key) {
      throw new HttpError(409, "invalid_state", "This release has no upload object key.");
    }
    if (release.created_by !== userId) {
      throw new HttpError(403, "forbidden", "Only the admin who created this draft can re-issue its upload URL.");
    }

    const uploadUrl = await presignUpload(release.apk_object_key, parsed.data.apkSizeBytes);

    return jsonResponse({ release: { id: release.id, apk_object_key: release.apk_object_key }, uploadUrl }, 200, cors);
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
