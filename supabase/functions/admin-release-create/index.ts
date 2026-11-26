// Section 7.3 #1. Validates input, creates a `draft` release row via the
// admin_release_create_draft RPC (which enforces admin authorization, the
// monotonic version_code rule, and writes the audit log), then returns a
// presigned PUT URL signed for that release's exact object key and
// declared content length.
import { releaseCreateInputSchema } from "../../../packages/shared/src/schemas.ts";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { presignUpload } from "../_shared/r2.ts";
import { requireUser } from "../_shared/supabase.ts";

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

    const parsed = releaseCreateInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(400, "invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.");
    }
    const input = parsed.data;

    const { data, error } = await client.rpc("admin_release_create_draft", {
      p_version_name: input.versionName,
      p_version_code: input.versionCode,
      p_release_notes: input.releaseNotes,
      p_is_mandatory: input.isMandatory,
      p_apk_file_name: input.apkFileName,
    });
    if (error) throw error;

    const release = data as { id: string; apk_object_key: string };
    const uploadUrl = await presignUpload(release.apk_object_key, input.apkSizeBytes);

    return jsonResponse({ release, uploadUrl, createdBy: userId }, 201, cors);
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
