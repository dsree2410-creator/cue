// Section 7.3 #4. Public. Accepts `latest` or a specific version_code plus
// a source, refuses drafts/archived releases, records a download row, and
// redirects to a short-lived presigned GET. Never returns an object key.
import { z } from "zod";
import { publicCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError } from "../_shared/errors.ts";
import { presignDownload } from "../_shared/r2.ts";
import { serviceRoleClient, userClient } from "../_shared/supabase.ts";

const querySchema = z.object({
  version: z.string().default("latest"),
  source: z.enum(["website", "in_app", "admin_link"]).default("website"),
});

export async function handler(req: Request): Promise<Response> {
  const preflight = handlePreflight(req, publicCorsHeaders);
  if (preflight) return preflight;

  try {
    if (req.method !== "GET") {
      throw new HttpError(405, "method_not_allowed", "Use GET.");
    }

    const url = new URL(req.url);
    const parsed = querySchema.safeParse({
      version: url.searchParams.get("version") ?? undefined,
      source: url.searchParams.get("source") ?? undefined,
    });
    if (!parsed.success) {
      throw new HttpError(400, "invalid_input", "Invalid version or source.");
    }
    const { version, source } = parsed.data;

    const service = serviceRoleClient();

    let query = service
      .from("releases")
      .select("id, apk_object_key, apk_file_name, state, version_code, version_name")
      .eq("state", "published");

    if (version === "latest") {
      query = query.order("version_code", { ascending: false }).limit(1);
    } else {
      const code = Number(version);
      if (!Number.isInteger(code) || code <= 0) {
        throw new HttpError(400, "invalid_input", "version must be 'latest' or a positive integer version_code.");
      }
      query = query.eq("version_code", code).limit(1);
    }

    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    if (!data) {
      throw new HttpError(404, "not_found", "No matching published release was found.");
    }
    if (!data.apk_object_key || !data.apk_file_name) {
      throw new HttpError(410, "gone", "This release has no downloadable file.");
    }

    // Best-effort attribution: an in-app download may carry the user's own
    // access token, but the endpoint itself never requires authentication.
    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const { data: userData } = await userClient(authHeader).auth.getUser();
      userId = userData.user?.id ?? null;
    }

    const { error: insertError } = await service.from("release_downloads").insert({
      release_id: data.id,
      source,
      user_id: userId,
    });
    if (insertError) throw insertError;

    const downloadUrl = await presignDownload(data.apk_object_key, data.apk_file_name);

    // Phase 4 (A3): the web app's real getDownloadUrl() needs to return
    // version_name/version_code/apk_file_name alongside the redirect
    // target so /android/[file]'s route (W18) can keep cross-checking a
    // requested filename against the release it actually resolves to —
    // additive, backward-compatible response headers rather than a body,
    // since a caller following the redirect never sees them either way.
    return new Response(null, {
      status: 302,
      headers: {
        Location: downloadUrl,
        "X-Cue-Version-Name": data.version_name,
        "X-Cue-Version-Code": String(data.version_code),
        "X-Cue-Apk-File-Name": data.apk_file_name,
        ...publicCorsHeaders,
      },
    });
  } catch (err) {
    return errorResponse(err, publicCorsHeaders);
  }
}

if (import.meta.main) Deno.serve(handler);
