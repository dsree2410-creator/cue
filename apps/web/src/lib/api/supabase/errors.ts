import { FunctionsHttpError } from "@supabase/supabase-js";
import { ApiError } from "../contracts";

/** Maps a PostgREST/RPC error's SQLSTATE (`.code`) to the same HTTP status
 * an Edge Function would use for the identical Postgres exception —
 * mirrors supabase/functions/_shared/errors.ts's errorResponse() exactly,
 * so a rule enforced directly by an RPC (called here) and the same rule
 * enforced by an Edge Function wrapping that RPC (Section 7.3) surface
 * identically to the UI either way. Never leaks the raw SQL error text
 * beyond what the RPC itself already chose to raise as its message. */
export function mapPostgrestError(error: { code?: string | null; message: string }): ApiError {
  const code = error.code;
  if (code === "42501") {
    return new ApiError(403, "forbidden", error.message || "You do not have permission to do that.");
  }
  if (code === "23514" || code === "22023" || code === "23505") {
    return new ApiError(400, "invalid_input", error.message || "The request was invalid.");
  }
  if (code === "P0002") {
    return new ApiError(404, "not_found", error.message || "The requested item was not found or is not in the expected state.");
  }
  if (code === "28000") {
    return new ApiError(401, "unauthenticated", "An active session is required.");
  }
  return new ApiError(500, "internal_error", error.message || "Something went wrong.");
}

/** Edge Functions (supabase/functions/_shared/errors.ts) always return
 * `{ error: { code, message } }` on a non-2xx response with the real HTTP
 * status already set — @supabase/supabase-js's `functions.invoke` surfaces
 * that as a FunctionsHttpError whose `.context` is the raw Response, so
 * the JSON body has to be read back out explicitly rather than trusting
 * the client library's own generic error message. */
export async function mapFunctionError(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { error?: { code?: string; message?: string } };
      if (body?.error) {
        return new ApiError(error.context.status, body.error.code ?? "internal_error", body.error.message ?? "Something went wrong.");
      }
    } catch {
      // Fall through to the generic mapping below — the function returned
      // a non-JSON or unexpected body.
    }
    return new ApiError(error.context.status, "internal_error", "Something went wrong.");
  }
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return new ApiError(500, "internal_error", message);
}
