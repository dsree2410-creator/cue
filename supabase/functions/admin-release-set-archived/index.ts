// Section 7.3 #3. Archive/restore; the Super-admin-only guard and the D2
// rollback semantics (the next-highest published release becomes current
// automatically, since "current" is derived) live in the
// admin_release_set_archived RPC.
import { z } from "zod";
import { adminCorsHeaders, handlePreflight } from "../_shared/cors.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";
import { requireUser } from "../_shared/supabase.ts";

const bodySchema = z.object({ releaseId: z.string().uuid(), archived: z.boolean() });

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
      throw new HttpError(400, "invalid_input", "releaseId (uuid) and archived (boolean) are required.");
    }

    const { data, error } = await client.rpc("admin_release_set_archived", {
      p_release_id: parsed.data.releaseId,
      p_archived: parsed.data.archived,
    });
    if (error) throw error;

    return jsonResponse({ release: data }, 200, cors);
  } catch (err) {
    return errorResponse(err, cors);
  }
}

if (import.meta.main) Deno.serve(handler);
