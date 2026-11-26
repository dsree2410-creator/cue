import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function env(name: string): string {
  const v = process.env[name];
  if (!v) {
    throw new Error(`Missing required environment variable: ${name}. See .env.example and docs/local-setup.md.`);
  }
  return v;
}

let cached: SupabaseClient | null = null;

/** A plain, cookie-less anon client for the public website's two reads
 * (current release, download resolution) — deliberately NOT
 * createSupabaseServerClient(), which calls next/headers's cookies() and
 * would silently force every page that calls it into fully dynamic
 * rendering, defeating the homepage's deliberate ISR (revalidate = 60,
 * Task 41). Neither of PublicApi's calls needs a signed-in identity —
 * get_latest_release_public/release-download are anon-callable by design
 * (Section 7.3) — so there's no session to read in the first place.
 * Holding one client instance is safe here: unlike the admin backend,
 * nothing about this client is ever per-user. */
export function publicSupabaseClient(): SupabaseClient {
  if (!cached) {
    cached = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
