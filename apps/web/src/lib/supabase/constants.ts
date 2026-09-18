// Split into its own module with zero other imports (no next/headers, no
// @supabase/ssr) so middleware.ts — which runs on the Edge runtime and
// cannot use next/headers's cookies() the way server.ts does — can import
// just this constant without pulling in anything Edge-incompatible.
export const SUPABASE_AUTH_COOKIE_BASE = "sb-cue-admin-auth";
