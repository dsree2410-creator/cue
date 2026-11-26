import "server-only";
import { SupabaseAdminBackend } from "./supabase/backend";

export type { AdminApi } from "./adminApi";
export type { AuthApi, AuthIdentity } from "./authApi";
export type { DownloadResolution, PublicApi, PublicRelease } from "./publicApi";
export * from "./contracts";

// Phase 4 (A3): the real Supabase-backed implementation, replacing
// Phase 3's MockAdminBackend at this one composition point — every screen
// and Server Action imports adminApi/authApi/publicApi from here, never a
// concrete class, so this is the only line that changed to make that
// swap. Stateless (see SupabaseAdminBackend's own comment), so one shared
// instance is safe under concurrent requests from different users.
//
// MockAdminBackend still exists (src/lib/api/mock/backend.ts) and is still
// exhaustively tested (backend.test.ts) — it's just no longer wired up
// here. Tests that need it construct their own instance directly:
// `import { MockAdminBackend } from "@/lib/api/mock/backend"`.
const backend = new SupabaseAdminBackend();

export const adminApi = backend;
export const authApi = backend;
export const publicApi = backend;
