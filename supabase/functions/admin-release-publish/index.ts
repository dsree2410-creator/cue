// Section 7.3 #2. Verifies the uploaded object in R2 (exists, size matches,
// ZIP/APK signature, streamed SHA-256 — see docs/decisions.md Section 7.4
// for what could and could not be verified) and only then calls the
// admin_release_publish RPC, which flips the row to `published` in one
// transaction. A release is never visible to users unless this completes.
import { z } from "zod";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { computeSha256, headObject, readsAsApkSignature } from "../_shared/r2.ts";
import { requireUser } from "../_shared/supabase.ts";

const bodySchema = z.object({ releaseId: z.string().uuid() });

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
      throw new HttpError(400, "invalid_input", "releaseId must be a UUID.");
    }

    const { data: release, error: fetchError } = await client
      .from("releases")
      .select("id, apk_object_key, apk_file_name, state")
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

    const info = await headObject(release.apk_object_key);
    if (!info.exists) {
      throw new HttpError(422, "upload_missing", "The APK has not finished uploading to R2 yet.");
    }

    const looksLikeApk = await readsAsApkSignature(release.apk_object_key);
    if (!looksLikeApk) {
      throw new HttpError(422, "invalid_apk", "The uploaded file is not a valid APK/ZIP.");
    }

    const sha256 = await computeSha256(release.apk_object_key);

    const { data, error } = await client.rpc("admin_release_publish", {
      p_release_id: release.id,
      p_apk_size_bytes: info.sizeBytes ?? null,
      p_apk_sha256: sha256,
    });
    if (error) throw error;

    return jsonResponse({ release: data }, 200, cors);
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
