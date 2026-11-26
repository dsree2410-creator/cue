import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./errors.ts";

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new HttpError(500, "misconfigured", `Missing required environment variable: ${name}`);
  return v;
}

// Full-privilege client, used only for the specific operations SQL cannot
// do (R2 object verification results, GoTrue Admin API calls) and for
// writes to tables that have no direct grant for any application role
// (release_downloads). Every other privileged mutation goes through a
// SECURITY DEFINER RPC called with the caller's own JWT, so authorization
// is enforced in one place (the database) and is pgTAP-testable.
export function serviceRoleClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// A client scoped to the caller's own access token, so RLS and auth.uid()
// behave exactly as they would for a direct PostgREST call from the portal
// or app.
export function userClient(authorizationHeader: string): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorizationHeader } },
  });
}

export async function requireUser(req: Request): Promise<{ userId: string; client: SupabaseClient }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw new HttpError(401, "unauthenticated", "Missing Authorization header.");
  }
  const client = userClient(authHeader);
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new HttpError(401, "unauthenticated", "Invalid or expired session.");
  }
  return { userId: data.user.id, client };
}
